// Prune a production build to what a fresh clone has: dist/scan keeps only
// lod/ and manifest.json (the full Poly Haven scans, ~3 GB, are gitignored
// and fetched by tools/scan-fetch.mjs). The game falls back to its own
// materials and neutral placeholders where a scan is missing.
// Usage: npm run build:lite   (or OUT=<dist dir> node tools/build-lite.mjs)
import {rm,stat} from 'node:fs/promises'
const out=process.env.OUT||'dist'
for(const dir of ['scan/tex','scan/model']){
  try{await stat(out+'/'+dir)}catch{continue}
  await rm(out+'/'+dir,{recursive:true,force:true})
  console.log('removed',out+'/'+dir)
}
