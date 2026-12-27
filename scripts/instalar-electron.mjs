// Depois do `pnpm install`, baixa o Electron. No Cloudflare Pages (que define CF_PAGES) só a versão web
// é gerada, e baixar o Electron só atrasaria o build.
if (process.env.CF_PAGES) console.log('Cloudflare Pages: Electron não é necessário para a versão web.')
else await import('electron/install.js')
