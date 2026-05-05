/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.certus.terminal',
  productName: 'Certus Terminal',
  copyright: 'Copyright © 2026 Certus Street Capital Management Limited',

  directories: {
    output: 'release',
    buildResources: 'build',
  },

  files: [
    'out/**/*',
    'dist/**/*',
  ],

  mac: {
    target: [
      { target: 'dmg', arch: ['arm64', 'x64'] },
    ],
    category: 'public.app-category.finance',
    darkModeSupport: true,
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
  },

  dmg: {
    contents: [
      { x: 130, y: 220 },
      { x: 410, y: 220, type: 'link', path: '/Applications' },
    ],
  },
};
