// Serves a `latest` segment next to the versioned pages of each component.
//
// Antora cannot do it with the static redirect facility: `latest_version_segment` would replace `X.Y`
// instead of aliasing it, and GitHub Pages cannot redirect on the server side.
// This script runs after `antora generate` and writes, for every page of the newest version of a component,
// a redirect page at `<component>/latest/<same path>` that points to `<component>/X.Y/<same path>`.
//
// Usage: node add-latest-redirects.mjs [site-dir] (default: docs)

import { readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs'
import { join, sep, posix, dirname } from 'node:path'

const siteDir = process.argv[2] ?? 'docs'
const siteUrl = (process.env.SITE_URL ?? 'https://kosi-libs.org').replace(/\/$/, '')
const latestSegment = 'latest'

const isVersion = (name) => /^\d+(\.\d+)*$/.test(name)

const compareVersions = (a, b) => {
    const pa = a.split('.').map(Number)
    const pb = b.split('.').map(Number)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
        if (diff !== 0) return diff
    }
    return 0
}

const subdirectories = (dir) =>
    readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory())

const htmlFiles = (dir) =>
    readdirSync(dir, { recursive: true }).filter((file) => file.endsWith('.html'))

const redirectPage = (component, version, page) => {
    const path = `/${component}/${version}/${page}`
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting to ${path}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${siteUrl}${path}">
<meta http-equiv="refresh" content="0; url=${path}">
<script>location.replace(${JSON.stringify(path)} + location.hash)</script>
</head>
<body>
<p>Redirecting to <a href="${path}">${path}</a>.</p>
</body>
</html>
`
}

let components = 0
let pages = 0

for (const component of subdirectories(siteDir)) {
    const componentDir = join(siteDir, component)
    const versions = subdirectories(componentDir).filter(isVersion).sort(compareVersions)
    if (versions.length === 0) continue
    if (versions.includes(latestSegment)) throw new Error(`${componentDir} already has a ${latestSegment} directory`)

    const version = versions[versions.length - 1]
    const versionDir = join(componentDir, version)
    for (const file of htmlFiles(versionDir)) {
        const page = file.split(sep).join(posix.sep)
        const target = join(componentDir, latestSegment, file)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, redirectPage(component, version, page))
        pages++
    }
    components++
    console.log(`${component}: ${latestSegment} -> ${version}`)
}

if (components === 0) throw new Error(`No versioned component found in ${siteDir}`)
console.log(`${pages} redirect pages written in ${components} components`)
