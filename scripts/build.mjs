import {build} from 'esbuild';import {mkdir,copyFile,writeFile,readFile} from 'node:fs/promises';
await mkdir('extensao-chrome/fonts',{recursive:true});await mkdir('extensao-chrome/icons',{recursive:true});
await build({entryPoints:['src/ui/app.js'],bundle:true,outfile:'extensao-chrome/app.js',format:'iife',target:'chrome120',loader:{'.woff2':'file'},external:['./fonts/*'],minify:false});
await build({entryPoints:['extension/background.js'],bundle:true,outfile:'extensao-chrome/background.js',format:'esm',target:'chrome120'});
await build({entryPoints:['src/capture/extract.js'],bundle:true,outfile:'extensao-chrome/capture.js',format:'iife',globalName:'IATecCapture',target:'chrome120',footer:{js:'IATecCapture.extractActiveResponse(document, location.href);'}});
await build({entryPoints:['src/images/page-capture.js'],bundle:true,outfile:'extensao-chrome/screenshot-page.js',format:'iife',globalName:'IATecScreenshot',target:'chrome120',footer:{js:'IATecScreenshot.prepareOriginal().then(value=>({ok:true,value}),error=>({ok:false,error:error.message}));'}});
await copyFile('src/ui/index.html','extensao-chrome/index.html');await copyFile('extension/manifest.json','extensao-chrome/manifest.json');
for(const weight of [400,600])await copyFile(`node_modules/@fontsource/source-sans-pro/files/source-sans-pro-latin-${weight}-normal.woff2`,`extensao-chrome/fonts/source-sans-pro-latin-${weight}-normal.woff2`);
// Package the supplied artwork at Chrome icon sizes.
for(const size of [16,32,48,128])await copyFile(`extension/icons/${size}.png`,`extensao-chrome/icons/${size}.png`);
let notices='# Dependências distribuídas\n\n';for(const [name,file] of [['html-to-image','LICENSE'],['jodit','LICENSE.txt'],['marked','LICENSE'],['dompurify','LICENSE'],['@fontsource/source-sans-pro','LICENSE']]){const pkg=JSON.parse(await readFile(`node_modules/${name}/package.json`,'utf8'));notices+=`\n## ${name} ${pkg.version}\n\n`+await readFile(`node_modules/${name}/${file}`,'utf8')+'\n';}await writeFile('THIRD_PARTY_NOTICES.md',notices);await writeFile('extensao-chrome/THIRD_PARTY_NOTICES.md',notices);
console.log('Extensão gerada em extensao-chrome/ (recursos locais).');

