# Public Hosting — Tailscale Funnel

**Public URL:** <https://ubuntu-proot.euplectes-tegus.ts.net/>

| Page | URL |
|---|---|
| Baseline (standard M-PESA) | <https://ubuntu-proot.euplectes-tegus.ts.net/index.html> |
| Enhanced prototype | <https://ubuntu-proot.euplectes-tegus.ts.net/enhanced_index.html> |
| Side-by-side demo | <https://ubuntu-proot.euplectes-tegus.ts.net/demo.html> |

The site is a static prototype. Nothing is installed on visitors' devices and no
real M-Pesa/Daraja calls are made.

---

## 1. How it is wired

```
Internet ──HTTPS(443)──> Tailscale Funnel (ubuntu-proot node)
                              │
                              ▼
                     http://127.0.0.1:8080
                              │
                     Python http.server (src/)
```

Three pieces must all be alive:

| Piece | What it is | How it is started |
|---|---|---|
| Web server | `python3 -m http.server 8080` serving `src/` | `bash start.sh` |
| Tailscale node | `tailscaled` inside the proot Ubuntu distro, host `ubuntu-proot` | `sv up tailscaled-proot` (runit-supervised) |
| Funnel | Tailscale funnel config: `443 → 127.0.0.1:8080` | `tailscale funnel --bg 8080` |

`funnel.sh` does all three in order and prints the URL.

---

## 2. Why the proot daemon

The native Termux `tailscaled` starts but never reaches `Running` on this device:

```
interface discovery: 23 ifs, v4=false v6=false
control: setPaused(true)
BackendState: NoState
```

It cannot enumerate Android's interfaces, so it stays paused. The Ubuntu
proot daemon (`tsctl`, Tailscale 1.92.3) uses userspace networking and works;
it shares the network namespace with Termux, so `127.0.0.1:8080` is the same
web server.

---

## 3. Tailnet policy requirement (already applied)

Funnel requires the `funnel` node attribute in the ACL policy. `ubuntu-proot`
is a **tagged** node (`tag:infra`, `tag:ally-containers`), and tagged nodes are
not covered by `autogroup:member`.

The policy now contains:

```json
{
  "nodeAttrs": [
    { "target": ["autogroup:member"], "attr": ["funnel"] },
    { "target": ["100.67.191.7"], "attr": ["funnel"] }
  ]
}
```

`100.67.191.7` is `ubuntu-proot`. If the node's IP changes, update this entry.
The rest of the ACL (groups, tag owners, app connector `gitty`, SSH rules) was
left untouched.

---

## 4. Operating it

```bash
cd /storage/emulated/0/FOURTH-YEAR/ussd-flow-mock

bash funnel.sh            # start server + daemon + funnel
bash funnel.sh status     # show funnel config
bash funnel.sh off        # remove public exposure (server keeps running)

bash stop.sh              # stop only the local web server
```

Useful checks:

```bash
proot-distro login ubuntu -- tsctl status
proot-distro login ubuntu -- tsctl logs 40
curl -sI https://ubuntu-proot.euplectes-tegus.ts.net/
```

---

## 5. Caveats

- **Public by design.** Anyone with the URL can open the prototype; Funnel
  provides HTTPS but no authentication. Do not put real data behind it.
- **Phone must stay online.** Funnel traffic terminates on this device; if it
  sleeps or loses Wi-Fi, the URL stops responding.
- **Funnel config persists** in the daemon's state, but after a reboot the
  proot daemon and the web server must be started again (`bash funnel.sh`).
  Re-running `funnel.sh` is idempotent.
- **Prototype only.** No M-Pesa API, Daraja, STK Push or USSD gateway is
  involved; the flows are simulated in JavaScript.
- The Termux native `tailscaled` (node `termmy`) is still in `NoState`; it is
  unrelated to the funnel host.

---

## 6. Verification

Checked over the public URL (not the tailnet):

```
/                      200
/index.html            200
/enhanced_index.html   200
/demo.html             200
/assets/style.css      200
/assets/main.js        200
/assets/mpesa_flow.js  200
/assets/enhanced_flow.js 200
```

Response header confirms Funnel TLS termination and the Python origin:

```
HTTP/2 200
server: SimpleHTTP/0.6 Python/3.14.10
```
