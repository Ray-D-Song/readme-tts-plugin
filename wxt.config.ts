import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: {
    permissions: [
      "activeTab",
      "storage"
    ],
    host_permissions: [
      "https://readme-tts.songraysmail.workers.dev/*",
      "http://localhost:*/*",
      "https://*/*"
    ]
  }
});
