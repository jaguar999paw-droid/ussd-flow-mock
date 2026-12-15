# KADUNDA user manual

KADUNDA is a feature-phone simulator running inside the browser. It is for
demonstration and play: no calls are placed, no messages are sent, and no money
moves. Everything is stored on your own device.

Open `http://127.0.0.1:8080/kadunda.html` (or the tailnet URL). The phone shows
its boot screen, then asks for a PIN. The demo PIN is **1234**. After that you
land on the Home Page; tap **Apps** (or OK / ☰) to open the app grid.

---

## Boot and lock

- **Boot** — the KADUNDA logo, `OS 1.1-retro`, a glowing pulse, a sweep line, a
  ~5 s progress bar, rotating startup lines and a short power-on tone (silent if
  key beeps are off). Press any key or tap to skip; it also finishes on its own.
- **Lock** — a large clock, the date, and four PIN dots. Type digits; OK or `#`
  submits; backspace or `*` deletes. A wrong PIN shakes the screen and clears the
  dots. After three wrong tries the demo hint appears.
- **Lock, restart, power off** — all in Settings. Restart replays the boot
  sequence; power off dims the screen and OK powers it back on.
- **Change PIN** — Settings → Change PIN. The new PIN must be four digits.

## The screen

From top to bottom:

- **Status bar** — signal, carrier, unread count, battery, clock.
- **Ticker** — a scrolling one-line hint or joke.
- **Breadcrumb** — where you are (`KADUNDA › Tools`).
- **Content** — the Home Page, the app grid, a rich app panel, a form or a game stage.
- **Input echo** — what you have typed so far.
- **Soft keys** — Back, Del, CLR, Send, Help, Menu.

Below the screen: the nav pad (OK / call / arrows / back / end), a symbol strip,
and the numeric keypad. The call key opens the dialer from the home screen.
The rounded-square `▦` button in the middle of the arrow cluster opens the app
grid; press it again (or the red back key) to return to the Home Page.

## Keys

| Key | What it does |
| --- | --- |
| `↑` `↓` `←` `→` | Move in menus, on the Home Page and on the app grid; left/right page through long menus |
| `OK` / `Enter` | Open the selected item, submit, or answer a call |
| `1`–`9` | Choose a menu item; on the Home Page, jump to an action; on the app grid, open that app |
| `#` | Send / submit |
| `*` | Back one screen; in some games it also quits |
| `End` | Lock from the Home Page; otherwise return to the Home Page |
| `Backspace` / `Del` | Delete one character |
| `Delete` / `CLR` | Delete everything typed |
| `*0` | Help for the current screen |
| `*9` | Main menu |
| `**` | Pause and get a resume code |
| `*1` `*2` `*3` | Music Corner, Movie Bucket, File Exchange |

The red back key and the on-screen `‹ Back` do the same thing. Every action is
tappable as well as typeable.

## The Home Page and app grid

Unlocking lands on the minimal **Home Page** (standby screen): a greeting with
your name and the date, a large clock, one slim now-playing/tonight strip with
a poster thumb, and a four-button dock — **Apps**, Messages, Dial, Lock.
Nothing else competes for attention until you choose an app; Theme, Settings
and everything else live behind **Apps**. The **KDN** plate (short for
KADUNDA) on the phone body below the screen is the device label; the status
bar and ticker stay on top and the soft-key bar stays at the bottom of every
screen. Move with the arrows, press OK, or tap. **Apps** (or the middle `▦`
key) opens the app grid.

The app grid shows a clock widget, the date, unread-message and battery chips, nine
app tiles, and a four-button dock (Dialer, Messages, Snake, Torch). Tiles are
selected with the arrows and opened with OK, or opened directly with `1`–`9`:

| Key | App | What is inside |
| --- | --- | --- |
| 1 | Music | Now-playing art, Library / Playlists / Recent tabs, local files |
| 2 | Movies | Poster grid, watchlist, ratings, random pick, export/import |
| 3 | Files | Deliberate file send/receive with a pairing code and history |
| 4 | Games | Snake II, Guess the Number, high scores |
| 5 | Tools | Calculator, calendar, alarm, stopwatch, torch, ringtones, fake call, solar charge |
| 6 | Messages | Inbox, chat bubbles, reply, compose, delete, mark all read |
| 7 | Contacts | Call, SMS, add, delete, call log |
| 8 | Profiles | General, silent, meeting, outdoor |
| 9 | Settings | Themes, image wallpapers, screensaver, sounds, lock/PIN, tailnet card, secret codes, about |

Apps open as real interfaces: the music hero with transport controls, a poster
grid for movies, switch rows in Settings, a calculator keypad, a month calendar,
chat bubbles, and a dialer. `↑`/`↓` highlights rows, OK activates, `*` goes back
and `End` returns to the Home Page. Digits are not menu choices inside a panel.

## Games

**Snake II** — move with the arrows or `2` `4` `6` `8`, pause with `5` or OK,
restart with OK after losing, quit with `*`. Eating food grows the snake and
raises the score; hitting a wall or yourself ends the round. The best score is
kept.

**Guess the Number** — the phone picks 1–100. Type a guess and press Send. It
answers higher/lower and counts your tries. The best (lowest) score is kept.

## Tools

- **Calculator** — type an expression such as `(250+50)/3`, press Send. Use
  `*` for multiply, `/` for divide. Division by zero is refused instead of
  showing `Infinity`.
- **Calendar** — month view; `←`/`→` move between months.
- **Alarm** — set a time (`07:30`). When it rings: `1` stops, `2` snoozes.
- **Stopwatch** — `1` start/stop, `2` lap, `3` reset, `*` close.
- **Torch** — fills the screen with white light. Tap it, or press `*` or `End`,
  to switch off.
- **Fake call** — a staged incoming call with a name and a running timer. OK
  answers, `*`/End hangs up. Useful for escaping conversations.
- **Solar charge** — adds 7 % to the battery. It does nothing real; please do
  not leave your actual phone in the sun.

## Messages and contacts

Open a message to read it; the unread counter drops. Reply sends a demo reply
(no SMS leaves the device) and the message appears in Sent. Compose asks for a
recipient and then a body; an empty body is rejected. Contacts can be called,
messaged, added and deleted. Everything is stored locally and survives a
reload.

## Dialer and calls

The dock's Dialer button (or the call key on home) opens a full keypad. Type up to
16 digits, use `⌫` and `CLR` to correct, and press **Call** or OK. The call stage
shows the number and a timer; end it with `*`, End or the on-screen End call
button. Calls are demo-only, but ended calls are written to the local call log.
Call log and Contacts are one tap away inside the dialer.

## Settings

- **Theme** — Nokia green, amber, ice, paper, night. Themes are global: boot,
  lock, Home Page, app grid, panels, stages, saver and power-off all recolour.
- **Wallpaper** — Sunset, City, LCD and Paper photos. The Home Page, app grid and
  lock screen use the same photo. The old bright pixel-grid wallpaper is retired.
- **Screensaver** — Off, 10 s, 20 s, 60 s. Any key or tap wakes it.
- **Key beeps / Vibration / Status bar** — individual switches.
- **Ringtone** — Nokia tune, beep, mosquito, ascend.
- **Lock phone / Restart / Power off** — device-like power controls.
- **Change PIN** — set a new four-digit PIN.
- **Tailnet test card** — shows the URL, host, mode and build. **Show URL**
  displays the address in a toast; the demo never asks for clipboard access.
- **About KADUNDA** — logo, OS, IMEI, battery and the local-first disclaimer.
- **Secret codes** — the old firmware-code Easter eggs.
- **Clear KADUNDA data** — puts the phone back to its first-run state.

Profiles are shortcuts over the same switches: silent turns sound and vibration
off, meeting keeps vibration only, outdoor turns both on.

## Secret codes

Type or tap these on the Secret Codes screen (Settings → Secret codes):

| Code | Result |
| --- | --- |
| `*#06#` | Device identity |
| `*#3310#` | Indestructible mode |
| `*#9999#` | Credit check |
| `*#0000#` | Firmware version |

There is also an arrow-key Easter egg on the launcher. It is not documented
here on purpose.

## Troubleshooting

- **No sound** — browsers block audio until you interact with the page. Tap
  once, and check that key beeps are on.
- **No vibration** — desktop browsers and many phones do not support it; the
  setting still works where it does.
- **Screensaver does not appear** — it only starts while you are idle; check
  the delay in Settings.
- **State looks odd** — Settings → Clear KADUNDA data.
- **Forgot PIN** — get three wrong and the demo hint appears; if the PIN was
  changed, clear data or reset `kadunda_ui_v1` in browser storage.
- **Page will not load** — start the local server (`./start.sh`) or check the
  funnel status (`bash funnel.sh status`).
