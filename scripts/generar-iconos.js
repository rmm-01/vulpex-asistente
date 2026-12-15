const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const TABLA_CRC = (() => { const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xedb88320 ^ (c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(b){ let c=0xffffffff; for(let i=0;i<b.length;i++) c=TABLA_CRC[(c^b[i])&0xff]^(c>>>8); return (c^0xffffffff)>>>0; }
function trozo(tipo,datos){ const largo=Buffer.alloc(4); largo.writeUInt32BE(datos.length,0); const cuerpo=Buffer.concat([Buffer.from(tipo,'ascii'),datos]); const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(cuerpo),0); return Buffer.concat([largo,cuerpo,crc]); }
function codificarPng(ancho,alto,pixeles){ const filas=Buffer.alloc((ancho*4+1)*alto); for(let y=0;y<alto;y++){ const inicio=y*(ancho*4+1); filas[inicio]=0; for(let x=0;x<ancho;x++){ const p=(y*ancho+x)*4; const d=inicio+1+x*4; filas[d]=pixeles[p]; filas[d+1]=pixeles[p+1]; filas[d+2]=pixeles[p+2]; filas[d+3]=pixeles[p+3]; } } const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(ancho,0); ihdr.writeUInt32BE(alto,4); ihdr[8]=8; ihdr[9]=6; return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), trozo('IHDR',ihdr), trozo('IDAT',zlib.deflateSync(filas,{level:9})), trozo('IEND',Buffer.alloc(0))]); }
function puntoEnPoligono(x,y,pts){ let dentro=false; for(let i=0,j=pts.length-1;i<pts.length;j=i++){ const xi=pts[i][0], yi=pts[i][1], xj=pts[j][0], yj=pts[j][1]; const cruza=((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi); if(cruza) dentro=!dentro; } return dentro; }
function mezclar(a,b,t){ return [Math.round(a[0]+(b[0]-a[0])*t),Math.round(a[1]+(b[1]-a[1])*t),Math.round(a[2]+(b[2]-a[2])*t)]; }
const poligonoCabeza = [[7,9],[25,19],[32,14],[39,19],[57,9],[52,35],[44,52],[32,59],[20,52],[12,35]];
const ojos = [[[20,27],[28,31],[20,35]], [[44,27],[36,31],[44,35]]];
const hocico = [[32,38],[38,46],[32,53],[26,46]];
function colorEn(x,y){ // x,y en viewBox 64
  if (!puntoEnPoligono(x,y,poligonoCabeza)) return null;
  const t = Math.min(1, Math.max(0, (x+y)/128));
  let color = mezclar([56,189,248],[37,99,235],t);
  if (ojos.some(p => puntoEnPoligono(x,y,p))) color = [15,23,42];
  else if (puntoEnPoligono(x,y,hocico)) color = [224,242,254];
  return color;
}
function disenarIcono(tamano){
  const pixeles = Buffer.alloc(tamano*tamano*4);
  const muestras = 3;
  for(let y=0;y<tamano;y++) for(let x=0;x<tamano;x++){
    let r=0,g=0,b=0,a=0;
    for(let sy=0;sy<muestras;sy++) for(let sx=0;sx<muestras;sx++){
      const px = ((x + (sx+0.5)/muestras) / tamano) * 64;
      const py = ((y + (sy+0.5)/muestras) / tamano) * 64;
      const c = colorEn(px,py);
      if(c){ r+=c[0]; g+=c[1]; b+=c[2]; a+=1; }
    }
    const total = muestras*muestras;
    const p=(y*tamano+x)*4;
    pixeles[p] = a ? Math.round(r/a) : 0;
    pixeles[p+1] = a ? Math.round(g/a) : 0;
    pixeles[p+2] = a ? Math.round(b/a) : 0;
    pixeles[p+3] = Math.round(a/total*255);
  }
  return codificarPng(tamano,tamano,pixeles);
}
function crearIco(png){ const cabecera=Buffer.alloc(6); cabecera.writeUInt16LE(0,0); cabecera.writeUInt16LE(1,2); cabecera.writeUInt16LE(1,4); const entrada=Buffer.alloc(16); entrada[2]=0; entrada[3]=0; entrada.writeUInt16LE(1,4); entrada.writeUInt16LE(32,6); entrada.writeUInt32LE(png.length,8); entrada.writeUInt32LE(22,12); return Buffer.concat([cabecera,entrada,png]); }
const carpeta = path.join(__dirname,'..','assets'); fs.mkdirSync(carpeta,{recursive:true});
const icono = disenarIcono(256);
fs.writeFileSync(path.join(carpeta,'icon.png'), icono);
fs.writeFileSync(path.join(carpeta,'icon.ico'), crearIco(icono));
fs.writeFileSync(path.join(carpeta,'tray.png'), disenarIcono(32));
fs.writeFileSync(path.join(carpeta,'tray@2x.png'), disenarIcono(64));
console.log('Iconos Vulpex generados en assets/');
