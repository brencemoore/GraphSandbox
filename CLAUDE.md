# GraphSandbox

A browser sandbox for creating and analyzing simple graphs.

## Git

- Work only on the `claude` branch. Never commit to or check out `main`.
- Commit locally at the end of every prompt that changes files.
- Never push.
- Before merging into `main`, run `npm run stamp` and commit the result, so browsers fetch the new JS and CSS together (`scripts/stamp-version.js`).

## Dependencies

- Do not add any package (npm, Python, or CDN) without asking first.
- Third-party files are vendored: npm installs them, `scripts/copy-dependencies.js` copies them into `css/` and `js/` (runs on `npm install`). New dependencies are added to its `DEPENDENCIES` list; never edit the copied files.
- Graph math runs in Python via Pyodide: core files are vendored in `js/pyodide/`; NumPy, SciPy and NetworkX load from Pyodide's CDN at runtime. The browser's graph is built in `py/graph_model.py` (with `arcs` for directed edges) and results are shaped in `py/graph_results.py`. Analyses live in `py/graph_math.py` (Metrics in `py/graph_properties.py`, whose property ids match the Metrics properties window in `js/metrics-settings.js`; the Routes tab in `py/graph_routes.py`, with Euler and Hamilton routes in `py/graph_traversals.py` and along directions in `py/graph_directed_routes.py`; the step-by-step maximum flow in `py/graph_flow.py`; other step-by-step walkthroughs in `py/graph_steps.py`, `py/graph_route_steps.py` and `py/graph_search_steps.py`, sharing the frame format in `py/step_frames.py`), the isomorphism check in `py/graph_compare.py`, file import and export in `py/graph_io.py`. Each file is loaded as its own Python module, so they import from each other with normal imports.

## Running

- `npm start` serves the app at http://localhost:8000 (`scripts/serve.py`). Pyodide does not work from `file://`.

## Code style

- Match the existing code in this repo, not other projects (e.g. PINN).
- Readable, maintainable, and scalable over clever: small single-purpose functions and files, descriptive names.
- 4-space indentation. Short comments only to label sections (`<!-- Sidebar -->`, `// Graph Canvas`).
- HTML: one attribute per line when an element has several; blank lines between sections.

## Frontend

- Plain JavaScript (CommonJS project), no frameworks.
- Use Bootstrap components and utility classes for layout and styling. Keep markup uncluttered.
- Ask before adding custom CSS. Any approved CSS goes in `css/style.css`, grouped by component.

## Prompts

- After finishing a job make sure to give the user any instructions needed to test and run the code/project themselves.

## Maintenance

- If significant functionality was changed, created, or removed from the website, update the `Help & about` area on the website and update the `README.md` file to reflect current functionality.
