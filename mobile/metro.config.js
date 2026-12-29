const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Translations, types and fonts come from the site, so both show the same thing.
config.watchFolders = [
  ...(config.watchFolders ?? []),
  path.resolve(__dirname, "../web/src"),
  path.resolve(__dirname, "../web/public/fonts"),
];
// Those files have no node_modules of their own when only the app is installed.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
// The local database runs as WebAssembly in the browser preview (npm run web).
config.resolver.assetExts.push("wasm");
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  return middleware(req, res, next);
};

module.exports = config;
