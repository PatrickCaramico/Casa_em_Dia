# Casa em Dia

[Português](README.md) · **English**

[![Tests](https://github.com/PatrickCaramico/Casa_em_Dia/actions/workflows/testes.yml/badge.svg)](https://github.com/PatrickCaramico/Casa_em_Dia/actions/workflows/testes.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-7B2FD6)](LICENSE)

A household board that organizes itself. It splits chores by **when each person is really available**, not by a blind 50/50.

Working from home doesn't make you the housekeeper. Getting home at 8 pm doesn't mean facing a pile of chores. Whoever has time and energy does the task, and the app evens things out over the following weeks.

Plain HTML, CSS and JavaScript: no build, no login. It works offline, and no data leaves your browser unless you turn on the optional home sync. **The app itself is in Brazilian Portuguese.** The name means, roughly, "home up to date".

**[Open Casa em Dia](https://patrickcaramico.github.io/Casa_em_Dia/)**. To look around without setting anything up, tap **Ver como funciona** ("See how it works") on the first screen.

![Today screen: a house with one lit window per finished chore, and each person's tasks](docs/hoje.webp)

Each of today's chores is a window. Finishing one turns the light on, in the color of whoever did it.

<img src="docs/celular-hoje.webp" alt="Today screen on a phone" width="265"> <img src="docs/celular-dia.webp" alt="One day in detail, by person and time of day" width="265"> <img src="docs/celular-exemplo.webp" alt="Example home, with a fixed notice that nothing there is saved" width="265">

## What it does

- **Explains every choice.** Each task says why it went to that person, in one sentence.
- **Respects real days.** Home office is protected time, late arrivals get at most 45 light minutes, and travel or illness never becomes a debt.
- **Learns real durations.** After a chore, one optional tap says whether it was faster, as expected or slower. The learned time is per task, never per person, and feeds the rotation.
- **Handles one-off days.** "Tomorrow I'm at the office, 8 to 7" changes only that date, with a preview before saving.
- **Forgives mistakes.** Reopen a finished task, fix who did it or when, and undo.
- **Never multiplies delays.** Ten days without sweeping is still one sweep.
- **Fits small moments.** "I have 10 minutes" builds a list that fits; "guests are coming" splits a quick clean-up.
- **Profiles** with photo or avatar, theme, text size and high contrast. There is no scoreboard between people.
- Shopping list, maintenance, home projects, history, a kitchen-tablet view and a printable week.

![Week screen: the agreed split and the next seven days](docs/semana.webp)

<img src="docs/celular-tempo.webp" alt="Notice after finishing a chore, asking how long it took" width="265"> <img src="docs/celular-pratica.webp" alt="Editing a task: 20 minutes estimated, about 30 in practice" width="265"> <img src="docs/celular-recuperar.webp" alt="Recovery screen when the saved board cannot be read" width="265">

## Your data

It stays in the browser, on that device. The app keeps one automatic copy per day of use (the last three), and you can download a backup at any time. If the saved board can't be read, nothing is erased: a recovery screen offers the latest copy or a backup, and keeps the damaged file.

**Sync between phones is optional and off by default.** It needs a free Supabase project that you create yourself; the public site has none configured. Content is encrypted on the device with the home code. The steps are in the [Portuguese README](README.md#ligar-a-sincronização-no-seu-site).

**What it doesn't do:** notify you while closed. That needs a server. It can export reminders to your phone's calendar instead.

## Install on a phone

- **Android (Chrome):** menu, then *Install app*. Long-press the icon for shortcuts: *Hoje* (today), *Tenho 10 minutos* (I have 10 minutes) and *Acabou* (we ran out of something).
- **iPhone (Safari):** *Share*, then *Add to Home Screen*. iOS has no icon shortcuts for web apps.

## For developers

There is no build step: edit and reload. Code, comments and tests are in Portuguese.

```bash
npm install           # once, only for the tests
npm test              # logic, sync against a local Postgres, theme contrast, a backup from every version
npm run navegador     # real flows in the browser, accessibility (axe), offline, two phones in sync
npm run orcamento     # package size and opening time against the budget
npm run servir        # http://localhost:8080
```

| Performance budget | Measured in 1.9.0 | Limit |
|---|---|---|
| Whole app, stored on the device | 594 KB | 700 KB |
| Transferred, compressed | 270 KB | 320 KB |
| Opening with nothing cached, 4G | 1.4 s | 2.5 s |
| Opening with the app cached | 0.4 s | 1.2 s |

Measured on GitHub's runner with 40 days of history, a connection of about 10 Mb/s and the CPU slowed down four times. It is not a real phone.

Tests run on Chromium. Safari and Firefox haven't been tested.

## License

[MIT](LICENSE). The Bricolage Grotesque and Figtree fonts are under the [SIL Open Font License](fontes/LICENCAS.txt).
