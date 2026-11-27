// Estende o app.json. EXPO_PUBLIC_BASE_URL só é usado no build web publicado em subpasta
// (ex.: GitHub Pages em /foca-app). No celular e em desenvolvimento fica vazio.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    baseUrl: process.env.EXPO_PUBLIC_BASE_URL || '',
  },
});
