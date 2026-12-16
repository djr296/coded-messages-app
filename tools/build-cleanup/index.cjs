const fs = require('node:fs');

// temp passes literal paths, never globs. Preserve its callback/sync API
// without retaining rimraf 2's obsolete glob dependency or expanding paths.
function optionsFor(options = {}) {
  return {
    recursive: true,
    force: true,
    maxRetries: options.maxBusyTries ?? 3,
    retryDelay: 100
  };
}

function removePath(target, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  if (typeof callback !== 'function') throw new TypeError('Cleanup callback is required.');
  fs.rm(target, optionsFor(options), callback);
}

removePath.sync = (target, options) => fs.rmSync(target, optionsFor(options));
module.exports = removePath;
