# Classroom

Classroom is a free, local-first science toolkit for secondary school lessons, experiments and projection. Open [Classroom](https://classroom.suprlab.net/). The [original GitHub Pages address](https://slowphase.github.io/classroom/) redirects to the custom domain.

## Tools

- **Data and measurement:** Graph maker, Data analyser, Scientific notation and significant figures, Unit converter.
- **Chemistry:** Equation balancer, Periodic table, Formula mass, Ionic formula builder.
- **Physics:** Physics solvers.
- **Biology:** Magnification calculator, Punnett square.
- **Classroom utilities:** Stopwatch, Countdown timer.

## Development and deployment

Classroom uses plain HTML, CSS and JavaScript. The entry page contains tool markup, element and ion data, and the tool controllers. Shared files handle styling, preferences, presentation, physics and unit conversions, and timing. Graph and chemistry notation are drawn with SVG and MathML. GitHub Pages serves the repository's `main` branch with no dependency install or build service.

1. Serve the project with `python3 -m http.server --bind 127.0.0.1` and open `http://127.0.0.1:8000/`. Use a modern browser and Node.js 20 or newer for development.
2. After runtime changes, run `python3 tools/update-offline-assets.py`, then run `node --test tests/*.test.cjs`. Commit the generated `offline-assets.js` with the changes.
3. GitHub Pages deploys from `main`. Check the production site over HTTPS and wait for **Offline ready**. When updating an already-open installation, close all tabs for that origin after saving your work so the new worker can take over.

The interface font, DM Sans, is self-hosted in `fonts/` under the SIL Open Font License (`fonts/DM-Sans-OFL.txt`) so it works offline. The asset list is generated from local HTML and manifest references. The worker verifies each file before activation and keeps an installed version together. It caches the app shell and its own dependencies only. Both the custom-domain root and a repository subpath use relative URLs. Each origin and browser profile has its own cache and preferences.

## Installation and offline use

- **iPad Safari:** Open Classroom, tap **Share → Add to Home Screen**, then open it from the Home Screen.
- **Mac Safari:** Open Classroom and choose **File → Add to Dock**, where available.
- **Chrome and related browsers:** Use the address-bar install icon or the browser's install menu when it appears. Classroom also works in a regular tab.

Open the app successfully online and wait for **Offline ready** in the browser profile or installed app you plan to use offline. Local tools and exports work with the cached release. External reference links need internet access. Browser settings, private browsing and storage eviction can prevent or remove offline access. Open the site online again to restore it.

## Privacy and browser limits

Classroom has no accounts, analytics or server-side submission of experiment data. The device stores the theme, atomic mass convention and countdown sound setting. Use **Preferences and installation → Reset preferences** to clear those settings, or use a private window on a shared device. Experimental work and timers stay in the currently open tab and are cleared by refreshing or closing it. Export data before leaving. Timer sounds and screen wake lock depend on browser and operating-system rules. A suspended or locked device may delay or miss an alarm. Presentation falls back to an expanded page when fullscreen is unavailable.

## Scientific sources

- [QCAA Chemistry formula and data book](https://www.qcaa.qld.edu.au/senior/senior-subjects/sciences/chemistry/assessment) for atomic mass conventions.
- [NIST periodic table](https://www.nist.gov/pml/periodic-table-elements) for the ground-state configuration reference. The periodic table identifies predicted configurations and retains their source link.
- The ion list contains selected common monatomic ions rather than every possible oxidation state.

## Physical acceptance checks

1. Install on an iPad mini, rotate between portrait and landscape, and check the theme selector, keyboard focus with an external keyboard, readable formulae and 44 px controls.
2. Open the installed app online, wait for **Offline ready**, then disable network access and reopen. Try a unit conversion and export a graph locally.
3. On the actual classroom projector, enter presentation from the Periodic table, Graph maker, a worked solver and the Countdown timer. Check the farthest seat for legibility, and exit with the on-screen button or Escape without losing the draft.
4. With the iPad or Mac awake and volume enabled, run a short countdown and check the audible alert from the room's normal speakers.
