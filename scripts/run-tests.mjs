// Lance les tests : compile chaque tests/*.test.ts avec esbuild dans un dossier
// temporaire, puis exécute `node --test` dessus.
//
// Le bundle est nécessaire car les modules du serveur s'importent entre eux sans
// extension et les fonctions base44 utilisent des spécificateurs `npm:`. La
// sortie va hors du dépôt : sous Windows, un dossier de build à la racine peut
// rester verrouillé (EPERM) et bloquer les exécutions suivantes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const testsDir = path.join(root, 'tests');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bordero-tests-'));

const localSdk = path.join(root, 'server', 'base44-sdk.ts');
const localStripe = path.join(root, 'server', 'stripe.ts');
const localRuntime = path.join(root, 'server', 'base44-runtime.ts');
const aliasNpm = {
  name: 'alias-npm-specifiers',
  setup(build_) {
    build_.onResolve({ filter: /^npm:@base44\/sdk/ }, () => ({ path: localSdk }));
    build_.onResolve({ filter: /^npm:stripe/ }, () => ({ path: localStripe }));
    build_.onResolve({ filter: /^base44:runtime$/ }, () => ({ path: localRuntime }));
    build_.onResolve({ filter: /^npm:/ }, (args) => {
      throw new Error(`Dépendance npm non gérée hors adaptateur : ${args.path} (${args.importer})`);
    });
  },
};

const entries = fs.readdirSync(testsDir).filter((name) => name.endsWith('.test.ts'));
const compiled = [];
for (const entry of entries) {
  const outfile = path.join(outDir, entry.replace(/\.ts$/, '.mjs'));
  await build({
    entryPoints: [path.join(testsDir, entry)],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    plugins: [aliasNpm],
    external: ['node:*'],
    // Les fonctions générées appellent `Deno.serve` au chargement du module.
    banner: {
      js: `globalThis.__denoServeHandlers = globalThis.__denoServeHandlers || [];
if (!globalThis.Deno) globalThis.Deno = {};
if (!globalThis.Deno.serve) globalThis.Deno.serve = function (h) { globalThis.__denoServeHandlers.push(h); return { finished: Promise.resolve() }; };`,
    },
    logLevel: 'warning',
  });
  compiled.push(outfile);
}

const result = spawnSync(process.execPath, ['--test', ...compiled], { stdio: 'inherit' });
try {
  fs.rmSync(outDir, { recursive: true, force: true });
} catch {
  // Dossier temporaire : le système le nettoiera.
}
process.exit(result.status ?? 1);
