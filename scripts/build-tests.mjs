// Compile les tests TypeScript en JS avant `node --test`.
// Les modules du serveur s'importent entre eux sans extension, ce que Node
// n'accepte pas en ESM : le bundle d'esbuild règle la résolution pour les tests.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const testsDir = path.join(root, 'tests');
// Hors node_modules : `node --test` ignore ce dossier lors de la découverte.
const outDir = path.join(root, 'tests-build');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Mêmes alias que le build du Worker : les fonctions base44 importent leur SDK
// et Stripe via des spécificateurs `npm:` que seule cette résolution connaît.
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
for (const entry of entries) {
  await build({
    entryPoints: [path.join(testsDir, entry)],
    outfile: path.join(outDir, entry.replace(/\.ts$/, '.mjs')),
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
}

console.log(`${entries.length} fichier(s) de test compilé(s) dans .tests-build/`);
