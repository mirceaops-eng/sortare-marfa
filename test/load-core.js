// Scoate logica de bază (Core) din index.html, ca testele să verifice exact codul publicat.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function loadCore() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const m = html.match(/<script>(\/\* Logica de bază[\s\S]*?)<\/script>/);
  if (!m) throw new Error('Nu găsesc scriptul Core în index.html');
  const module = { exports: {} };
  vm.runInNewContext(m[1], { module, BigInt, Map, Set, Math, Number, String, Array, Object, Infinity, isNaN });
  return module.exports;
};
