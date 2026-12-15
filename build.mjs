import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');
// Sprite index, horizontal and vertical position, size in viewport units, tilt.
const stickers=[
 [2,17,20,6,-16],[0,8,40,8,-9],[1,23,58,7,12],[9,9,76,6,-14],
 [14,30,32,3.8,13],[7,21,90,5.6,-10],[12,38,89,4.8,15],[17,35,9,4,8],
 [6,84,23,7.3,13],[3,93,44,7,-12],[5,78,59,7,9],[11,87,82,6.5,-18],
 [10,71,89,5.3,14],[21,72,35,4.2,-12],[13,63,12,4.3,12],[16,53,94,3.5,7],
 [18,3,14,3.5,-8],[22,97,92,4,16],[20,43,3,3,-8],[4,4,96,4.2,-11]
];
const stickerMarkup='<div class="stickerSky" aria-hidden="true" inert>'+stickers.map(([icon,x,y,size,tilt],i)=>{
 const side=y>16&&y<85;
 const style='--x:'+x+'%;--y:'+y+'%;--edge:'+(x<50?3:97)+'%;--size:'+size+'vw;--tilt:'+tilt+'deg;--speed:'+(4+i%5)+'s;--delay:-'+(i*.7)+'s;--sprite:'+(icon%6*20)+'% '+(Math.floor(icon/6)*100/3)+'%';
 return '<i class="'+(side?'side':'')+'" style="'+style+'"></i>';
}).join('')+'</div>';
const withStickers=file=>read(file).replace('<!-- rally stickers -->',stickerMarkup);
const constants=[['motionTheme',read('motion.css')],['stickerAssets',Object.fromEntries(['sticker-repeat.webp','sticker-sheet.webp'].map(name=>[name,fs.readFileSync(name).toString('base64')]))],['referenceTheme',read('reference-theme.css')],['mobileHero',fs.readFileSync('rally-mobile.webp').toString('base64')],['heroImage',fs.readFileSync('rally-hero.webp').toString('base64')],['doodleArt',fs.readFileSync('doodles.png').toString('base64')],['defaultQuestions',JSON.parse(read('questions.json'))],['pdfAssets',Object.fromEntries(['pdf.mjs','pdf.worker.mjs'].map(name=>[name,fs.readFileSync('vendor/'+name+'.gz').toString('base64')]))],['editor',read('editor.js')],['qr',read('join.svg')],['page',withStickers('index.html')],['dashboard',withStickers('dashboard.html')]].map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n');
fs.mkdirSync('dist/server',{recursive:true});
fs.writeFileSync('dist/server/index.js',constants+'\n'+read('vendor/qrcode.js')+'\n'+read('worker.mjs'));
fs.cpSync('drizzle','dist/server/drizzle',{recursive:true});
