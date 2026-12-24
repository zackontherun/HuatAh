const fs=require('fs');
const out=process.argv[2]||'dist'; // node build.js [folder]
let h=fs.readFileSync('src/index.src.html','utf8');
const rep=(tag,file)=>{h=h.replace(`/*${tag}*/`,()=>fs.readFileSync(file,'utf8').replace(/<\/script/gi,'<\\/script'));};
rep('ENGINE','src/engine.js');rep('ART','src/art.js');rep('SCENE','src/scene.js');if(fs.existsSync('src/mini.js'))rep('MINI','src/mini.js');if(fs.existsSync('src/thumbs.js'))rep('THUMBS','src/thumbs.js');rep('UI','src/ui.js');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/index.html',h);fs.copyFileSync('three.min.js',out+'/three.min.js');console.log('built',h.length);
const v=fs.readFileSync('src/ui.js','utf8').match(/const APP_VER = '([^']+)'/)[1];fs.writeFileSync(out+'/version.json',JSON.stringify({v})+'\n');console.log('version',v);
