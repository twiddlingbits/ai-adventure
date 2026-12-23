import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const origin = "https://www.takealantern.com";
const pages = {
  "index.html": {
    title: "Take a Lantern | Play AI Text Adventures and Illustrated RPGs",
    description: "Play Colossal Cave Adventure or explore an illustrated RPG in your browser. Tell the AI Game Master what you want to try in your own words.",
  },
  "about.html": {
    title: "How to Write an AI Text Adventure | About Take a Lantern",
    description: "Learn how Take a Lantern works and write your own text adventure with open-source tools. Build puzzles in JSON or describe an RPG in Markdown.",
  },
  "history.html": {
    title: "The History of Adventure Games | Take a Lantern",
    description: "Follow adventure games from tabletop role-playing and Colossal Cave through Zork, graphic adventures and online worlds to AI Game Masters.",
  },
};

function escape(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Render public fields only. The existing client replaces these cards with live
// controls after it knows whether a player has a saved journey.
export function publicCard(item, mode, first) {
  const image = item.cover ? "/covers/" + encodeURIComponent(item.cover) : "/take-a-lantern.svg";
  const details = [item.difficulty, item.duration, item.illustrated ? "Illustrated" : "Text only"];
  return `<article class="story-card" data-theme="${escape(item.id)}">
    <img class="card-art" alt="" ${first ? 'loading="eager"' : 'loading="lazy"'} src="${image}">
    <div class="card-copy"><p class="card-kicker">A ${mode} adventure</p>
      <h3>${escape(item.title)}</h3>
      <p class="card-estimates">${escape(details.filter(Boolean).join(" · "))}</p>
      <p class="card-description">${escape(item.description)}</p>
      <span class="primary" aria-hidden="true" style="visibility:hidden">&nbsp;</span>
    </div></article>`;
}

function catalog(html, cards) {
  for (const [id, mode, items] of [["catalog-list", "Thinking", cards.thinking], ["classic-list", "Classic", cards.classic]]) {
    const grid = `<div id="${id}" class="story-grid">`;
    if (!html.includes(grid + "</div>")) throw Error("Missing empty catalog grid " + id);
    const listings = items.map((item, i) => publicCard(item, mode, mode === "Thinking" && i === 0));
    html = html.replace(grid, () => grid + listings.join("\n"));
  }
  if (cards.classic.length) html = html.replace(/(<section id="classic-shelf"[^>]*) hidden>/, "$1>");
  return html.replace('<section id="thinking-shelf"', '<noscript><p>Enable JavaScript to play these adventures.</p></noscript><section id="thinking-shelf"');
}

export function prepareSearchPages(client, cards) {
  for (const [file, { title, description }] of Object.entries(pages)) {
    const path = join(client, file);
    let html = readFileSync(path, "utf8");
    if (html.includes('rel="canonical"')) continue;
    const home = file === "index.html";
    const url = origin + (home ? "/" : "/" + file);
    const site = { "@context": "https://schema.org", "@type": "WebSite", name: "Take a Lantern", url };
    const head = [
      `<title>${escape(title)}</title>`,
      `<meta name="description" content="${escape(description)}">`,
      `<link rel="canonical" href="${url}">`,
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="Take a Lantern">',
      `<meta property="og:title" content="${escape(title)}">`,
      `<meta property="og:description" content="${escape(description)}">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:image" content="${origin}/dragon-coin.jpg">`,
      '<meta property="og:image:alt" content="A cloaked adventurer offers a gold coin to a dragon.">',
      '<meta name="twitter:card" content="summary_large_image">',
    ];
    if (home) {
      head.push('<link rel="preload" as="image" href="/adventure.webp" fetchpriority="high">');
      head.push(`<script type="application/ld+json">${JSON.stringify(site)}</script>`);
      html = catalog(html, cards);
    }
    writeFileSync(path, html.replace(/<title>[^<]*<\/title>/, () => head.join("\n  ")));
  }

  const shell = join(client, "classic.html");
  const html = readFileSync(shell, "utf8");
  if (!html.includes('name="robots"')) {
    writeFileSync(shell, html.replace("</head>", '<meta name="robots" content="noindex">\n</head>'));
  }
}
