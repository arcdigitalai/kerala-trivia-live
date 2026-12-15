# Kerala trivia live

A live trivia game for the *Kerala 101 for Australians* webinar.

- **Players** open a link (or scan a QR code) on their phone, type their name and play.
- **The host screen** shows who has joined, then a live leaderboard that re-orders as people answer, then a podium at the end.
- **One game per presentation.** Each game has its own 4-letter code, its own questions and its own leaderboard. Old games stay in your list with their winner.

Faster correct answers score more (500 to 1,000 points each, 20 seconds per question). Ties are broken by total answer time.

## Files

| File | What it is |
|---|---|
| `index.html`, `player.js` | The player page (phones) |
| `host.html`, `host.js` | The host page: create games, run the big screen |
| `questions.js` | Default questions (first answer is the correct one) |
| `config.js` | **Your settings**: Firebase keys, host email, wording |
| `store.js` | Data layer (Firebase, or demo mode) |
| `database.rules.json` | Security rules for the database |
| `firebase.json` | Firebase Hosting setup |
| `style.css`, `qrcode.js` | Styles and the QR code library (MIT licence) |

---

## 1. Try it first in demo mode (5 minutes, no setup)

While `config.js` has no Firebase key, the app runs in **demo mode**: everything is saved in one browser, so you can test on one computer.

```bash
cd kerala-trivia-live
npx serve .            # or: python -m http.server 8000
```

Open `http://localhost:3000/host.html` (or port 8000), create a game, then open the player link in two or three other tabs and play.
(Opening the HTML files directly from your folder won't work, because browsers block JavaScript modules from `file://`.)

## 2. Go live with Firebase (free, about 20 minutes)

1. Go to <https://console.firebase.google.com> and **create a project** (Google Analytics not needed).
2. **Build → Realtime Database → Create database.** Choose the **Singapore (asia-southeast1)** location, the closest to Perth, and start in **locked mode**.
3. **Build → Authentication → Get started.** Under *Sign-in method*, enable **Anonymous** (for players) and **Google** (for you, the host).
4. **Project settings → General → Your apps → Web app (`</>`).** Register an app called "Kerala trivia" and copy the `firebaseConfig` values into `config.js`. Make sure `databaseURL` is filled in (it looks like `https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app`).
5. In `config.js`, set `HOST_EMAIL` to your Google address. In `database.rules.json`, replace **both** `you@example.com` with the same address, in lower case.
6. Deploy (needs Node.js):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --project YOUR-PROJECT-ID
   ```
   This publishes the site at `https://YOUR-PROJECT-ID.web.app` and applies the database rules.
7. Open `https://YOUR-PROJECT-ID.web.app/host.html`, sign in with Google, and create a test game.

**Custom web address (optional):** In *Hosting → Add custom domain* you can use something like `trivia.luxehavenkochi.com`. If you do, also add it under *Authentication → Settings → Authorized domains*, or Google sign-in won't work there.

## 3. Running it in a webinar

**Before the day**
1. On the host page, create a game named after the presentation (for example *Kerala 101 · 31 Jan 2027*). Edit the questions if you like. Your last question set is remembered.
2. Note the game's code. Its player link is `https://YOUR-SITE/?g=CODE`. Put that link (or a QR code of it) on **slide 32** of the Canva deck, so people can join before you reach the game.

**On the day**
1. Open the game on the host page in its own browser tab, click **Full screen**, and share that tab in Zoom when you reach the trivia.
2. People scan the QR code or type the address and code. Their names pop up under **Who's here**. Also post the player link in the Zoom chat.
3. Click **Start game**. Everyone plays at their own pace and the leaderboard updates live.
4. Click **End game and show results** for the podium. Players' phones show their final position.
5. Click **All games** to go back. The game is kept with its winner.

**Host controls** appear at the bottom of the screen when you move the mouse and hide after a few seconds:
- **Start game**, **End game and show results**, **Reopen game**
- **Clear players**: removes everyone and returns the game to the lobby (click twice to confirm)
- **Copy player link**, **Full screen**, **All games**
- To remove a rude name, hover over it and click ✕ twice.

## Good to know

- **Capacity and cost.** Firebase's free Spark plan allows about 100 people connected to the database at once. For a bigger webinar, switch the project to the pay-as-you-go Blaze plan; a game like this costs cents. Check Firebase's pricing page for current limits.
- **Players don't need an account.** They're signed in anonymously in the background. If they reload, they keep their place and score.
- **Security.** Only your Google account can create, start, end or delete games. Players can only write their own entry. Scores are worked out on each phone and the answers are in the page data, so a determined techie could cheat. That's fine for a fun webinar game, but don't use it for prizes of real value.
- **Privacy.** Names and scores are visible to everyone in the game; the join screen says so. Delete old games from the host page when you no longer need them.
- **Changing wording or links** (Luxe Haven message, footer, seconds per question): edit `config.js`, then run `firebase deploy` again.
