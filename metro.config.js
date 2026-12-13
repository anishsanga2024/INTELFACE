const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add support for WASM files
config.resolver.assetExts.push(
  // Add WASM extension
  'wasm'
);

// Configure source extensions to include WASM
config.resolver.sourceExts.push('wasm');

// Add transformer for WASM files
config.transformer.getTransformOptions = async () => ({
  transform: {
    experimentalImportSupport: false,
    inlineRequires: false,
  },
});

module.exports = config;
