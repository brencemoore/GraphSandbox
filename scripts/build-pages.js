// Builds the feature pages (max-flow/index.html, ...) and sitemap.xml from scripts/pages.js.
// The pages are plain HTML so search engines can read them without running the app. They use the
// app's stylesheets with the same ?v= version as index.html. Run with `npm run pages` after
// changing scripts/pages.js; the generated files are committed so GitHub Pages can serve them.

const fs = require("fs");
const path = require("path");
const { SITE, PAGES } = require("./pages");

const ROOT = path.resolve(__dirname, "..");
const APP_NAME = "GraphSandbox";
const AUTHOR = "Brence Moore";


// The version index.html's own files carry (see scripts/stamp-version.js), so pages and app share cached files.
function currentVersion() {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    return html.match(/css\/style\.css\?v=([\w.-]+)"/)[1];
}


function escapeAttribute(text) {
    return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}


function indent(lines, spaces) {
    const padding = " ".repeat(spaces);
    return lines.split("\n").map(line => (line ? padding + line : line)).join("\n");
}


// Head

function structuredData(page, url) {
    const data = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": page.title,
        "url": url,
        "description": page.description,
        "isPartOf": {
            "@type": "WebApplication",
            "name": APP_NAME,
            "url": SITE,
            "applicationCategory": "EducationalApplication",
            "operatingSystem": "Any (web browser)",
            "isAccessibleForFree": true,
        },
        "author": { "@type": "Person", "name": AUTHOR },
    };

    return JSON.stringify(data, null, 4);
}


function head(page, version) {
    const url = `${SITE}${page.slug}/`;
    const title = `${page.title} – ${APP_NAME}`;
    const description = escapeAttribute(page.description);

    return `<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <!-- Search and Sharing -->
    <title>${title}</title>

    <meta
        name="description"
        content="${description}">

    <link
        rel="canonical"
        href="${url}">

    <meta
        name="theme-color"
        content="#12806a">

    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${APP_NAME}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">

    <script type="application/ld+json">
${indent(structuredData(page, url), 8)}
    </script>

    <link
        rel="icon"
        href="../favicon.svg"
        type="image/svg+xml">

    <link rel="stylesheet" href="../css/bootstrap.min.css">
    <link rel="stylesheet" href="../css/bootstrap-icons.min.css">
    <link rel="stylesheet" href="../css/style.css?v=${version}">

    <!-- Theme: follows the app's dark mode setting (js/settings.js) -->
    <script src="../js/page-theme.js?v=${version}"></script>
</head>`;
}


// Body

function stepList(steps) {
    return steps.map(step => `<li class="mb-2">${step}</li>`).join("\n");
}


function section(part) {
    const paragraphs = part.paragraphs.map(paragraph => `<p>${paragraph}</p>`).join("\n\n");
    return `<section class="mb-5">
    <h2 class="h4">${part.heading}</h2>

${indent(paragraphs, 4)}
</section>`;
}


function otherTools(page) {
    const links = PAGES
        .filter(other => other !== page)
        .map(other => `<li class="mb-2"><a href="../${other.slug}/">${other.heading.replace(/^./, letter => letter.toUpperCase())}</a></li>`)
        .join("\n");

    return `<section class="mb-5">
    <h2 class="h4">More tools in ${APP_NAME}</h2>

    <ul class="list-unstyled">
${indent(links, 8)}
        <li class="mb-2"><a href="../">Draw and analyze any graph: matrices, eigenvalues, centrality and more</a></li>
    </ul>
</section>`;
}


// The header's guide links; the current page is marked for screen readers and shown as active.
function guideLinks(page) {
    return PAGES.map(other => {
        const current = other === page;
        return `<li class="nav-item">
    <a
        class="nav-link px-2 text-nowrap${current ? " active fw-semibold text-accent" : " text-body-secondary"}"
        href="../${other.slug}/"${current ? `\n        aria-current="page"` : ""}>
        ${other.navLabel}
    </a>
</li>`;
    }).join("\n");
}


function body(page) {
    return `<body class="bg-body">

    <!-- Skip Link: the first stop for keyboard users -->
    <a
        class="visually-hidden-focusable position-absolute top-0 start-0 m-2 px-3 py-2 bg-body border rounded shadow-sm z-3"
        href="#content">
        Skip to content
    </a>

    <!-- Header -->
    <header class="border-bottom">
        <div class="container d-flex flex-wrap align-items-center gap-2 gap-md-3 py-3">

            <a
                class="d-flex align-items-center gap-2 fs-5 fw-semibold text-body text-decoration-none"
                href="../">
                <i
                    class="bi bi-share-fill text-accent"
                    aria-hidden="true"></i>
                <span>Graph<span class="text-accent">Sandbox</span></span>
            </a>

            <a
                class="btn btn-accent btn-sm ms-auto order-md-last"
                href="../">
                Open ${APP_NAME}
            </a>

            <nav
                class="col-12 col-md-auto"
                aria-label="Guides">
                <ul class="nav flex-nowrap overflow-x-auto">
${indent(guideLinks(page), 20)}
                </ul>
            </nav>

        </div>
    </header>


    <!-- Content -->
    <main
        class="container py-5"
        id="content"
        tabindex="-1">
        <div class="row"><div class="col-lg-8 mx-auto">

            <h1 class="fw-semibold mb-3">${page.heading}</h1>

            <p class="lead text-body-secondary mb-4">${page.lead}</p>

            <div class="d-flex flex-wrap gap-2 mb-5">
                <a
                    class="btn btn-accent btn-lg"
                    href="../${page.open}">
                    <i class="bi bi-play-fill me-1"></i>
                    ${page.openLabel}
                </a>
                <a
                    class="btn btn-outline-secondary btn-lg"
                    href="../${page.empty}">
                    Start with an empty graph
                </a>
            </div>

            <section class="mb-5">
                <h2 class="h4">How to use it</h2>

                <ol>
${indent(stepList(page.steps), 20)}
                </ol>
            </section>

${indent(page.sections.map(section).join("\n\n"), 12)}

${indent(otherTools(page), 12)}

        </div></div>
    </main>


    <!-- Footer -->
    <footer class="border-top">
        <div class="container py-4 small text-body-secondary">
            ${APP_NAME} is a free graph theory sandbox that runs in your browser. Nothing you draw leaves your computer.
        </div>
    </footer>

</body>`;
}


function pageHtml(page, version) {
    return `<!DOCTYPE html>
<html lang="en">

${head(page, version)}

${body(page)}

</html>
`;
}


// Sitemap

function sitemap() {
    const today = new Date().toISOString().slice(0, 10);
    const urls = [SITE, ...PAGES.map(page => `${SITE}${page.slug}/`)]
        .map(url => `    <url>\n        <loc>${url}</loc>\n        <lastmod>${today}</lastmod>\n    </url>`)
        .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}


// Build

const version = currentVersion();

PAGES.forEach(page => {
    const folder = path.join(ROOT, page.slug);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "index.html"), pageHtml(page, version));
});

fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemap());
console.log(`Built ${PAGES.length} pages and sitemap.xml (version ${version}).`);
