# alanzhao.ca

Personal engineering portfolio. Plain HTML, CSS and JavaScript: no build step, no installs.

## View it locally

Double-click `index.html`.

## Edit content

Everything you'd want to change is in **`js/data.js`**: projects, experience, the about page, the photo gallery and the links.

- **Project or about photos:** put the file in `images/projects/<project>/` or `images/about/`, then add its path in `js/data.js`. Paths are case-sensitive on the live site.
- **Resume:** replace `Alan_Zhao_Resume.pdf` (same name).
- **After changing anything in `js/`:** bump the `?v=` number on the three `<script>` lines at the bottom of `index.html`, so visitors' browsers load the new version instead of a cached old one.

## Files

- `index.html`: every page (landing, project and experience pages, about), built from `js/data.js`
- `js/wave.js`: the dots background
- `js/wave-lines.js`: the lines background
- `project.html`: forwards old `project.html?id=...` links to the new pages
- `CNAME`: the custom domain

## Publish

Commit and push to `main` (GitHub Desktop: **Commit to main**, then **Push origin**). GitHub Pages updates alanzhao.ca about a minute later.
