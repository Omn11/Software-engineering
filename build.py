#!/usr/bin/env python3
"""
build.py

Produces one runnable copy of the application per sprint from the single
source in src/, plus sw.js with its file list from Sprint 4 onwards.

    python3 build.py

Output, in dist/:

    sprint-1/ ... sprint-5/     each a runnable folder (index.html, css, js)
    html/personal-manager-sprint-N.html
                                each sprint as one self-contained file
    index.html                  a page linking to all five

How each sprint is cut:

    1. config.js gets that sprint's number, so App.has() turns on exactly
       the stories delivered up to and including that sprint.
    2. Files that belong to a later sprint are left out completely, so the
       Sprint 1 folder contains no reminder, settings or coach code at all.

Edit src/, never dist/. dist/ is rebuilt from scratch every time.
"""

import hashlib
import json
import os
import re
import shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")

# Every script, in load order, with the sprint it first appears in.
SCRIPTS = [
    ("js/config.js", 1),
    ("js/core.js", 1),
    ("js/ui.js", 1),
    ("js/reminders.js", 3),
    ("js/views/shared.js", 1),
    ("js/views/onboarding.js", 1),
    ("js/views/dashboard.js", 1),
    ("js/views/tasks.js", 1),
    ("js/views/habits.js", 1),
    ("js/views/money.js", 1),
    ("js/views/notes.js", 2),
    ("js/views/settings.js", 4),
    ("js/coach.js", 5),
    ("js/views/coach.js", 5),
    ("js/app.js", 1),
]

SPRINT_NAMES = {
    1: "Foundation",
    2: "Core Module Completion",
    3: "Feature Completion and Testing",
    4: "Improvements and Data Control",
    5: "Interactive Design",
}

DESIGN_FROM = 5   # css/design.css, US55
OFFLINE_FROM = 4  # sw.js, manifest and icons, US51


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


def scripts_for(n):
    return [p for p, s in SCRIPTS if s <= n]


def config_for(n):
    text = read(os.path.join(SRC, "js", "config.js"))
    text, count = re.subn(r"sprint:\s*\d+,\s*// SPRINT", "sprint: %d, // SPRINT" % n, text)
    if count != 1:
        raise SystemExit("config.js: could not find the SPRINT line")
    return text


def index_for(n):
    html = read(os.path.join(SRC, "index.html"))
    tags = "\n".join('  <script src="%s"></script>' % p for p in scripts_for(n))
    block = ("<!-- SCRIPTS:BEGIN  Sprint %d build. Load order matters. -->\n%s\n  <!-- SCRIPTS:END -->"
             % (n, tags))
    html, count = re.subn(r"<!-- SCRIPTS:BEGIN.*?<!-- SCRIPTS:END -->", lambda m: block, html, flags=re.S)
    if count != 1:
        raise SystemExit("index.html: could not find the SCRIPTS block")
    html = html.replace("<title>Personal Manager</title>",
                        "<title>Personal Manager, Sprint %d</title>" % n)
    if n < DESIGN_FROM:
        html = strip_block(html, "DESIGN")
    if n < OFFLINE_FROM:
        html = strip_block(html, "OFFLINE")
    return html


def strip_block(html, name):
    out, count = re.subn(r"\s*<!-- %s:BEGIN.*?<!-- %s:END -->" % (name, name), "", html, flags=re.S)
    if count != 1:
        raise SystemExit("index.html: could not find the %s block" % name)
    return out


def service_worker(out):
    """Writes sw.js with every file in the folder and a version made from
    their contents, so any change produces a new cache name."""
    files, digest = [], hashlib.sha256()
    for base, _, names in os.walk(out):
        for name in sorted(names):
            full = os.path.join(base, name)
            rel = os.path.relpath(full, out).replace(os.sep, "/")
            if rel in ("sw.js", "SPRINT.md"):
                continue
            files.append(rel)
            with open(full, "rb") as fh:
                digest.update(rel.encode() + fh.read())
    files.sort()
    text = read(os.path.join(SRC, "sw.js"))
    text, a = re.subn(r'var VERSION = "[^"]*"; // VERSION',
                      'var VERSION = "%s"; // VERSION' % digest.hexdigest()[:12], text)
    text, b = re.subn(r"var FILES = \[\]; // FILES",
                      lambda m: "var FILES = %s; // FILES" % json.dumps(["./"] + files), text)
    if a != 1 or b != 1:
        raise SystemExit("sw.js: could not find the VERSION or FILES line")
    write(os.path.join(out, "sw.js"), text)
    return len(files)


def story_list(n):
    text = read(os.path.join(SRC, "js", "config.js"))
    pairs = re.findall(r"(US\d\d):\s*(\d)", text)
    return sorted(s for s, sp in pairs if int(sp) <= n)


def build_folder(n):
    out = os.path.join(DIST, "sprint-%d" % n)
    write(os.path.join(out, "index.html"), index_for(n))
    write(os.path.join(out, "css", "styles.css"), read(os.path.join(SRC, "css", "styles.css")))
    if n >= DESIGN_FROM:
        write(os.path.join(out, "css", "design.css"), read(os.path.join(SRC, "css", "design.css")))
    for p in scripts_for(n):
        text = config_for(n) if p == "js/config.js" else read(os.path.join(SRC, p))
        write(os.path.join(out, p), text)
    if n >= OFFLINE_FROM:
        write(os.path.join(out, "manifest.webmanifest"), read(os.path.join(SRC, "manifest.webmanifest")))
        os.makedirs(os.path.join(out, "icons"), exist_ok=True)
        for name in os.listdir(os.path.join(SRC, "icons")):
            shutil.copy(os.path.join(SRC, "icons", name), os.path.join(out, "icons", name))
        service_worker(out)
    stories = story_list(n)
    write(os.path.join(out, "SPRINT.md"),
          "# Sprint %d, %s\n\nThis folder is the application as it stood at the end of Sprint %d.\n"
          "Open index.html in a browser to run it.\n\nStories included (%d): %s\n"
          % (n, SPRINT_NAMES[n], n, len(stories), ", ".join(stories)))
    return out


def build_standalone(n, folder):
    html = read(os.path.join(folder, "index.html"))
    css = read(os.path.join(folder, "css", "styles.css"))
    if n >= DESIGN_FROM:
        css += "\n\n" + read(os.path.join(folder, "css", "design.css"))
        html = strip_block(html, "DESIGN")
    # A single file opened from disk is already offline, and a service
    # worker cannot run from a file, so the offline tags are not needed.
    if n >= OFFLINE_FROM:
        html = strip_block(html, "OFFLINE")
    js = "\n\n".join("/* ===== %s ===== */\n%s" % (p, read(os.path.join(folder, p)))
                     for p in scripts_for(n))
    # A function as the replacement so backslashes in the code are left alone.
    html = re.sub(r'\s*<link rel="stylesheet" href="css/styles\.css">',
                  lambda m: "\n  <style>\n" + css + "\n  </style>", html)
    html = re.sub(r"<!-- SCRIPTS:BEGIN.*?<!-- SCRIPTS:END -->",
                  lambda m: "<script>\n" + js + "\n  </script>", html, flags=re.S)
    leftover = re.findall(r'(?:src|href)="(?!https?:|data:|#|mailto:)([^"]+)"', html)
    if leftover:
        raise SystemExit("standalone sprint %d still references: %s" % (n, leftover))
    path = os.path.join(DIST, "html", "personal-manager-sprint-%d.html" % n)
    write(path, html)
    return path


def build_launcher():
    rows = "\n".join(
        '      <li><a href="sprint-%d/index.html">Sprint %d</a>'
        '<span>%s</span></li>' % (n, n, SPRINT_NAMES[n]) for n in range(1, 6))
    write(os.path.join(DIST, "index.html"), """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Personal Manager, all sprints</title>
  <style>
    :root { --ink:#1f2124; --muted:#6b7078; --line:#e2e5e9; --bg:#ffffff; color-scheme: light; }
    @media (prefers-color-scheme: dark) {
      :root { --ink:#eef0f3; --muted:#9aa1aa; --line:#353a41; --bg:#1b1e22; color-scheme: dark; }
    }
    body { margin:0; background:var(--bg); color:var(--ink);
           font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif; }
    main { max-width:520px; margin:0 auto; padding:48px 20px; }
    h1 { font-size:24px; margin:0 0 6px; }
    p { color:var(--muted); margin:0 0 24px; }
    ul { list-style:none; padding:0; margin:0; border:1px solid var(--line); border-radius:12px; }
    li { display:flex; justify-content:space-between; gap:12px; padding:14px 16px;
         border-bottom:1px solid var(--line); }
    li:last-child { border-bottom:0; }
    a { color:var(--ink); font-weight:700; }
    span { color:var(--muted); font-size:14px; text-align:right; }
  </style>
</head>
<body>
  <main>
    <h1>Personal Manager</h1>
    <p>The application at the end of each sprint. Each one keeps its own data, so they never interfere with each other. Single-file copies are in the html folder.</p>
    <ul>
%s
    </ul>
  </main>
</body>
</html>
""" % rows)


def main():
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    for n in range(1, 6):
        folder = build_folder(n)
        path = build_standalone(n, folder)
        print("Sprint %d: %d scripts, %d stories, %s (%.0f KB)" % (
            n, len(scripts_for(n)), len(story_list(n)),
            os.path.relpath(path, ROOT), os.path.getsize(path) / 1024))
    build_launcher()
    print("Launcher: dist/index.html")


if __name__ == "__main__":
    main()
