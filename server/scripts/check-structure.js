// Checks the server code is wired together: every relative require() points at a real file,
// and every name taken from it is really exported. Run: npm run check
const fs = require("fs");
const path = require("path");
const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const files = [];
const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        if (f.name === "node_modules" || f.name.startsWith(".")) continue;
        const p = path.join(d, f.name);
        if (f.isDirectory()) walk(p);
        else if (p.endsWith(".js")) files.push(p);
    }
};
walk(root);
if (fs.existsSync(path.join(root, "../api"))) walk(path.join(root, "../api"));

const resolve = (from, req) => {
    const base = path.resolve(path.dirname(from), req);
    for (const c of [base, base + ".js", path.join(base, "index.js")]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    return null;
};
const exportsOf = (file) => {
    const s = fs.readFileSync(file, "utf8");
    const names = new Set();
    const m = s.match(/module\.exports\s*=\s*\{([\s\S]*?)\};?\s*$/m);
    if (m) for (const part of m[1].split(",")) {
        const k = part.trim().split(/[:\s(]/)[0].replace(/^\.\.\./, "");
        if (k) names.add(k);
    }
    for (const x of s.matchAll(/module\.exports\.(\w+)\s*=/g)) names.add(x[1]);
    for (const x of s.matchAll(/(?:^|\n)exports\.(\w+)\s*=/g)) names.add(x[1]);
    const whole = /module\.exports\s*=\s*(?!\{)/.test(s);
    return { names, whole, spread: m && /\.\.\./.test(m[1]) };
};

let bad = 0;
for (const f of files) {
    const s = fs.readFileSync(f, "utf8");
    for (const x of s.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=\s*require\(\s*["'](\.[^"']+)["']\s*\)|require\(\s*["'](\.[^"']+)["']\s*\)(?:\.(\w+))?/g)) {
        const req = x[2] || x[3];
        const target = resolve(f, req);
        const rel = path.relative(root, f);
        if (!target && !req.includes("node_modules")) {
            console.log(`MISSING FILE   ${rel}: require("${req}")`);
            bad++;
            continue;
        }
        if (!target) continue;
        const ex = exportsOf(target);
        const wanted = x[1] ? x[1].split(",").map((p) => p.trim().split(":")[0].trim()).filter(Boolean) : x[4] ? [x[4]] : [];
        for (const w of wanted) {
            if (!ex.names.has(w) && !ex.spread && !ex.whole) {
                console.log(`MISSING EXPORT ${rel}: "${w}" from ${path.relative(root, target)}`);
                bad++;
            }
        }
    }
}
console.log(`${files.length} files checked, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
