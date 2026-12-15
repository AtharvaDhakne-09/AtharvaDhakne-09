'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { THEMES } = require('./lib/themes');
const { getAvatar40x40Grid } = require('./lib/png-avatar');
const { fetchGitHubData, buildFallbackCalendar } = require('./lib/github-api');

const { generateHeader } = require('./cards/header');
const { generateAbout } = require('./cards/about');
const { generateStack } = require('./cards/stack');
const { generateStreak } = require('./cards/streak');
const { paginateProjects, generateProjectsPage } = require('./cards/projects');
const { generateLinks, generateSingleLink } = require('./cards/links');
const { generateFooter } = require('./cards/footer');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'profile.config.json');
const OUT_DIR = path.join(ROOT_DIR, 'assets', 'svgs');

async function main() {
  const offline = process.argv.includes('--offline');
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

  let ghData;
  if (offline) {
    // Preview only: synthetic calendar. The default (online) path requires
    // GITHUB_TOKEN and uses live GraphQL contribution data (see github-api.js).
    ghData = {
      calendar: buildFallbackCalendar(config.username),
      projects: [...config.projects],
      avatarBuffer: null,
      source: 'offline-config',
    };
  } else {
    ghData = await fetchGitHubData(config);
  }

  const avatarFullPath = config.avatarPath ? path.resolve(ROOT_DIR, config.avatarPath) : null;
  const { grid: avatarGrid, source: avatarSource } = getAvatar40x40Grid(avatarFullPath, ghData.avatarBuffer);

  const data = {
    config,
    calendar: ghData.calendar,
    projects: ghData.projects,
    avatarGrid,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Remove SVGs of deleted cards / stale project pages so they never linger
  // (removed: stats towers, languages matrix, per-project cards, old projects page).
  const STALE_SVG = /^(stats|languages)-(dark|light)\.svg$|^project-\d+-(dark|light)\.svg$|^projects-\d+-(dark|light)\.svg$|^projects-(dark|light)\.svg$/;
  for (const name of fs.readdirSync(OUT_DIR)) {
    if (STALE_SVG.test(name)) fs.unlinkSync(path.join(OUT_DIR, name));
  }

  const projectPages = paginateProjects(data.projects);

  const written = [];
  const writeSvg = (filename, content) => {
    const outPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(outPath, content, 'utf8');
    written.push(filename);
  };

  for (const themeName of ['dark', 'light']) {
    const theme = THEMES[themeName];

    writeSvg(`header-${themeName}.svg`, generateHeader(theme, data));
    writeSvg(`about-${themeName}.svg`, generateAbout(theme, data));
    writeSvg(`stack-${themeName}.svg`, generateStack(theme, data));
    writeSvg(`streak-${themeName}.svg`, generateStreak(theme, data));

    // All projects, paginated 4 per page (2x2), for both themes.
    projectPages.forEach((pageProjects, pageIdx) => {
      writeSvg(
        `projects-${pageIdx + 1}-${themeName}.svg`,
        generateProjectsPage(theme, pageProjects, pageIdx, projectPages.length)
      );
    });

    writeSvg(`links-${themeName}.svg`, generateLinks(theme, data));
    writeSvg(`footer-${themeName}.svg`, generateFooter(theme, data));

    const links = config.links || {};
    ['instagram', 'github', 'linkedin', 'email'].forEach((key, idx) => {
      if (links[key]) {
        writeSvg(`link-${key}-${themeName}.svg`, generateSingleLink(theme, key, links[key], idx));
      }
    });
  }

  // Keep README.md's Projects section in sync with the generated pages, so
  // every project page is embedded (and no stale page is referenced).
  const README_PATH = path.join(ROOT_DIR, 'README.md');
  if (fs.existsSync(README_PATH)) {
    const readme = fs.readFileSync(README_PATH, 'utf8');
    const blocks = projectPages
      .map((_, pageIdx) => {
        const n = pageIdx + 1;
        return `<!-- Featured Projects: page ${n}/${projectPages.length} (2x2 clickable repo cards) -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/svgs/projects-${n}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/svgs/projects-${n}-light.svg">
  <img src="assets/svgs/projects-${n}-light.svg" alt="Featured Projects - page ${n}" width="840">
</picture>`;
      })
      .join('\n\n<br/>\n\n');
    const replacement = `<!-- BEGIN GENERATED PROJECTS -->\n${blocks}\n<!-- END GENERATED PROJECTS -->`;
    if (/<!-- BEGIN GENERATED PROJECTS -->[\s\S]*?<!-- END GENERATED PROJECTS -->/.test(readme)) {
      fs.writeFileSync(README_PATH, readme.replace(/<!-- BEGIN GENERATED PROJECTS -->[\s\S]*?<!-- END GENERATED PROJECTS -->/, replacement), 'utf8');
    } else {
      console.warn('[generate] README.md project markers not found; skipping README update.');
    }
  }

  console.log(`Generated ${written.length} SVG files in ${path.relative(ROOT_DIR, OUT_DIR)}`);
  console.log(`Data source: ${ghData.source} | Avatar source: ${avatarSource}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
