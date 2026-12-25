// Turns the web export into an installable site. Usage: node scripts/web-postbuild.js <dir> <base path>
const fs = require('fs');
const [dir, base = ''] = process.argv.slice(2);
const name = 'HASSAN AMANA VIJORA';
fs.copyFileSync('assets/icon.png', `${dir}/icon.png`);
fs.writeFileSync(`${dir}/manifest.json`, JSON.stringify({
  name, short_name: 'HAV', start_url: `${base}/`, scope: `${base}/`, display: 'standalone',
  background_color: '#083EAA', theme_color: '#14566E',
  icons: [{ src: `${base}/icon.png`, sizes: '1024x1024', type: 'image/png' }],
}));
const head = `<link rel="manifest" href="${base}/manifest.json"><link rel="apple-touch-icon" href="${base}/icon.png">` +
  `<meta name="theme-color" content="#14566E"><style>body{background:#EAF1F4}#root{max-width:720px;margin:0 auto;background:#fff}</style>`;
const html = fs.readFileSync(`${dir}/index.html`, 'utf8').replace('</head>', `${head}</head>`);
fs.writeFileSync(`${dir}/index.html`, html);
fs.writeFileSync(`${dir}/404.html`, html); // so that reloading any page still opens the app
fs.writeFileSync(`${dir}/.nojekyll`, ''); // GitHub Pages must serve the _expo folder
