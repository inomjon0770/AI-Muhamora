# School Assistant AI — Muhomor

A website and an installable app (PWA) for schools. It has an AI tutor and assistant (Gemini), eMaktab grades and journal data, and Duolingo-style learning. It also includes a live link to **School Assistant Mini**, a robot with a screen.

- **Languages:** Uzbek, Russian and English
- **Themes:** light, dark and system
- **Roles:** student, teacher and administration

## Tez boshlash (UZ)

1. [Node.js](https://nodejs.org) 22 yoki undan yangi versiyasini oʻrnating.
2. Shu papkada `npm start` buyrugʻini ishga tushiring.
3. Brauzerda oching:
   - Sayt: http://localhost:3000
   - Ilova: http://localhost:3000/app
   - Robot ekrani: http://localhost:3000/robot
4. Telefon yoki robot bitta Wi-Fi tarmogʻida boʻlsa, server terminalda koʻrsatgan `http://192.168.x.x:3000` manzilini oching.
5. Android ilovasi: `School-Assistant-AI.apk` faylini telefonga oʻtkazing va oʻrnating. U mustaqil ishlaydi: kompyuter va server kerak emas, AI uchun faqat internet kerak. Server faqat robot bilan ishlash uchun kerak. Uning manzili *Profil → Server manzili* boʻlimida.

## Run

```bash
npm start          # starts the server on http://localhost:3000 (no npm install needed)
npm run check      # verifies every translation key exists in uz / ru / en
```

Node 22 or newer is required. The server has no dependencies.

### Configuration

The server reads its settings from `.env`:

| Variable | Meaning |
|---|---|
| `GEMINI_API_KEY` | Google Gemini key. It is used only by the server and is never sent to the browser. |
| `GEMINI_MODEL` | Preferred model, default `gemini-2.5-flash`. |
| `PORT` | Default `3000`. |
| `EMAKTAB_API_URL` | Leave empty until the school gets official eMaktab API access (see below). |

`.env` is in `.gitignore`. Keep real keys out of `.env.example`.

## Pages

| URL | What it is |
|---|---|
| `/` | Website with features, the learning path, the AI demo, mascot moods, the robot, eMaktab, security and the roadmap. |
| `/app` | The app. First-time setup asks for language, theme, role and name. |
| `/robot?code=XXXX` | Full-screen display for the robot: face, voice, lectures and announcements. |
| `/presentation` | Animated 14-slide project presentation (arrows / space to move, F for full screen). Built from `presentation/deck.html` with `node scripts/build-presentation.mjs` (add `--url https://…` to bake a fixed demo address into the QR code). |

### Sharing it on the internet (free, temporary)

With the server running, in a second terminal:

```
ssh -R 80:127.0.0.1:3000 nokey@localhost.run
```

It prints an `https://….lhr.life` address that anyone can open. Use `127.0.0.1`, not `localhost` (the tunnel gets 502 errors otherwise). The address changes when the tunnel restarts, and the free tier is slow. For a permanent free address, deploy the folder to a host such as Render (Node web service, `npm start`, set `GEMINI_API_KEY` in its environment). Every visitor uses your Gemini quota.

### Installing on a phone

Open `http://<computer-ip>:3000/app` on the phone over the same Wi-Fi. The server prints this address when it starts.

- **Android / Chrome:** menu → *Install app*.
- **iPhone / Safari:** Share → *Add to Home Screen*.

The app shell then works offline. AI features need a network connection.

### Android APK

`School-Assistant-AI.apk` (in the project root) is a **standalone** app for Android 7 and newer. It doesn't need the computer or the server.

- **What's inside:** the website and app from `public/` are bundled in the APK. They are served inside the app at `https://appassets.androidplatform.net`, so pages open even without internet.
- **AI:** the app calls Gemini directly from the phone. AI features need internet.
- **⚠️ The Gemini key is inside the APK.** `build.ps1` reads it from `.env` and hides it with a XOR mask. That only stops casual reading; anyone determined can extract the key from the APK. Give the APK only to people you trust. If it leaks, rotate the key in Google AI Studio or Google Cloud, update `.env`, rebuild, and reinstall.
- **Robot:** the robot link (live screen, command queue, ESP32) still runs on the school server. Its address is pre-filled at build time, for example `http://192.168.1.110:3000`, and can be changed under *Profile → Server address*. The server allows these cross-origin calls (CORS on `/api/robot/*`).
- **Native features:** a small bridge (`window.SAAndroid`) provides:
  - Gemini calls;
  - the clipboard;
  - saving CSV files to *Downloads*;
  - printing or saving as PDF;
  - voice input on the AI page through the system speech recogniser.

  In a browser, the page uses the server and the normal web APIs instead.
- **Network access (robot only):** the phone must reach the computer on port 3000. On Windows, set the Wi-Fi network to *Private* and allow the port. Run this in an administrator PowerShell:

  ```powershell
  Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
  New-NetFirewallRule -DisplayName "School AI (3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
  ```

To rebuild it you need JDK 17 and the Android SDK (`ANDROID_HOME`). Gradle is not needed:

```powershell
powershell -ExecutionPolicy Bypass -File android\build.ps1                      # robot server = this PC's LAN IP
powershell -ExecutionPolicy Bypass -File android\build.ps1 -Server http://192.168.1.110:3000 -Version 1.3 -VersionCode 4
```

Raise `-VersionCode` with every build you hand out, so it installs as an update. The build copies the current `public/` folder, so rebuild after any web change.

The first build creates `android/school-ai.keystore`. Keep this file, because Android installs updates only when they are signed with the same key. Its password is in `build.ps1`, so don't publish the keystore.

## Features by role

**Student**
- Home screen with rating, latest grades, schedule (‹ › to change day), homework and daily quests.
- Diary.
- Statistics, with a table view and AI analysis.
- Learning path: AI-generated 5-question lessons with hearts, XP, streaks, a class league and badges.

**Teacher**
- Class overview and at-risk students.
- Sortable class table with CSV export.
- AI tools: tests (printable, with answer key), lesson plans, materials and reports.

**Administration**
- School KPIs, class results, attendance and alerts.
- AI reports.
- Announcements, which the robot can read aloud.

**Everyone**
- AI page: chat history, voice input, read-aloud and *send to robot*. The AI sees a summary of the user's own school data.
- News, profile and portfolio, eMaktab, and robot control.

## eMaktab

eMaktab has no public API. The app connects in three honest ways:

1. **Demo data.** This is the default, and every screen marks it as demo data.
2. **File import (works now).** Export grades from eMaktab, then go to *eMaktab → Import file*.
   - Accepted: CSV with `,`, `;` or tab separators. Headers can be in Uzbek, Russian or English.
   - Student file: `date,subject,grade` (also `sana,fan,baho` or `дата,предмет,оценка`).
   - Teacher journal file: `class,student,date,subject,grade` (also `sinf,oʻquvchi,…`).
   - The app has a download button for a template.
3. **Official API.** When the school is granted access, put the address in `EMAKTAB_API_URL`. Until then the app shows "awaiting access".

The app connects only to the school system. There are no university connections.

## Robot (School Assistant Mini)

The robot's tablet or Raspberry Pi browser opens `http://<server-ip>:3000/robot`.

1. The screen shows a pairing code.
2. In the app, go to *Robot*, enter the code and press *Connect*.
3. From the app you can then:
   - make it speak or read an announcement;
   - generate and read an AI lecture, with each sentence highlighted;
   - answer questions;
   - change the face;
   - send movement commands.
4. On the robot screen, press *Ask a question* and speak. The answer comes from the AI and is read aloud.

Tap the screen once after opening it. Browsers only allow sound after a tap.

### Wheels and sensors (ESP32 / Arduino)

The microcontroller polls about once a second:

```
GET  /api/robot/<CODE>/poll
→ {"commands":[{"type":"move","direction":"forward"},
               {"type":"follow_line","on":true},
               {"type":"goto_room","room":"214"},
               {"type":"halt"}]}
```

Minimal ESP32 sketch (Arduino core, `HTTPClient` + `ArduinoJson`):

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* URL = "http://192.168.1.10:3000/api/robot/TEST42/poll";

void setup() { WiFi.begin("SSID", "PASSWORD"); while (WiFi.status() != WL_CONNECTED) delay(300); }

void loop() {
  HTTPClient http; http.begin(URL);
  if (http.GET() == 200) {
    JsonDocument doc; deserializeJson(doc, http.getString());
    for (JsonObject c : doc["commands"].as<JsonArray>()) {
      String type = c["type"];
      if (type == "move")        drive(c["direction"]);      // forward / back / left / right
      else if (type == "follow_line") lineFollow = c["on"];   // IR line sensors
      else if (type == "goto_room")   targetRoom = c["room"]; // count room markers on the line
      else if (type == "halt")        stopMotors();
    }
  }
  http.end(); delay(1000);
}
```

Other endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /api/robot/<CODE>/command` | Send a command. The body is `{type, text, title, lang, mood, direction, room, on}`. |
| `GET /api/robot/<CODE>/status` | Returns whether the screen and the hardware are online, plus the last commands. |
| `GET /api/robot/<CODE>/stream` | Server-sent events used by the robot screen. |

The link is meant for a school's local network. Anyone who knows the code can send commands, so run it on a trusted Wi-Fi network.

## Project layout

```
server.js            static files + Gemini proxy + robot link + eMaktab status
public/index.html    website        public/app.html   app        public/robot.html  robot screen
public/css/          base (tokens & components), app, landing, robot
public/js/           core (state, i18n, theme, AI client), i18n (uz/ru/en), app (router),
                     student, staff (teacher/admin), aipage, shared (profile, news, eMaktab, robot),
                     records, data (demo), charts, mascot, icons, md, landing, robot
scripts/check-i18n.js
android/             APK: AndroidManifest.xml, src/ (MainActivity: WebView + SAAndroid bridge), res/, build.ps1
```
