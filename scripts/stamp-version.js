// Stamps a new version onto the app's own scripts and stylesheet in index.html and the feature pages ("?v=...").
// Browsers keep files for a while after a deploy; a new version makes them fetch every changed
// file together, so an updated page never runs with an older cached script. Run before deploying.

const fs = require("fs");
const path = require("path");

const { PAGES } = require("./pages");

const ROOT = path.resolve(__dirname, "..");
const FILES = ["index.html", ...PAGES.map(page => path.join(page.slug, "index.html"))];
const VERSIONED_LINK = /(\.(?:js|css))\?v=[\w.-]+"/g;


function timestamp() {
    return new Date().toISOString().slice(0, 16).replace(/\D/g, "");
}


function stamp(file, version) {
    const fullPath = path.join(ROOT, file);

    if (!fs.existsSync(fullPath)) {
        return 0;
    }

    const html = fs.readFileSync(fullPath, "utf8");
    fs.writeFileSync(fullPath, html.replace(VERSIONED_LINK, `$1?v=${version}"`));
    return (html.match(VERSIONED_LINK) || []).length;
}


const version = timestamp();
const count = FILES.reduce((total, file) => total + stamp(file, version), 0);
console.log(`Stamped version ${version} on ${count} links in ${FILES.length} pages.`);
