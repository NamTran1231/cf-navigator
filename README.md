# CF Navigator

Adaptive Codeforces problem recommender, weakness analyzer, and interactive skill-tree roadmap built with React, TypeScript, Vite, and Tailwind CSS.

## Features
- **Live Profile Sync:** Enter any Codeforces handle to fetch rating, submission history, and tag stats via the public Codeforces API (with local problemset caching).
- **Smart Next-Problem Picker:** Sweet-spot mode (`rating` to `+200`), Roadmap mode, and Custom filter mode—plus spoiler-free hidden tags and an Upsolve Queue.
- **Interactive Skill-Tree Roadmap:** 4 beginner-to-specialist stages (800 → 1600) with auto-tracked progress bars, XP, concepts to study, and curated guides.
- **Analytics & Focus Tools:** Rating distribution chart, Weakness Radar with 1-click tag drills, daily solve streak, and a 45-minute problem timer.

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```

Includes production security headers (`public/_headers` for Netlify / Cloudflare Pages and `vercel.json` for Vercel).
