# AGENTS.md

## Cursor Cloud specific instructions

This is a purely **static** personal portfolio site (`index.html` + `css/`, `js/`, `img/`). There
is no build step and no backend — no dependencies are installed by the update script.

- Serve it with any static file server from the repo root, e.g.:
  ```
  python3 -m http.server 8003
  ```
  then open `http://localhost:8003/`.
- `CNAME` pins the production domain for GitHub Pages; it does not affect local serving.
