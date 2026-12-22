// Downloads the scanned (photogrammetry) PBR textures and models the game uses
// from Poly Haven (https://polyhaven.com, all CC0) into public/scan/.
//   node tools/scan-fetch.mjs            everything in the lists below
//   node tools/scan-fetch.mjs <id>...    only those ids
// Textures: colour, OpenGL normal, AO/roughness/metal pack and displacement, JPEG.
// Models: glTF with its .bin and textures. Only asset ids are sent.
import {mkdir,writeFile,access,stat} from 'node:fs/promises'
import path from 'node:path'

const UA='asset-fetch/1.0'
export const textures={
  // id: resolution
  asphalt_04:'4k',asphalt_02:'4k',worn_asphalt:'4k',road_damaged_clean:'2k',asphalt_snow:'2k',tarred_gravel:'2k',
  forest_leaves_02:'4k',forest_leaves_03:'4k',forest_leaves_04:'2k',leaves_forest_ground:'4k',forest_ground_04:'2k',forest_floor:'2k',
  forrest_ground_01:'2k',brown_mud_leaves_01:'2k',dry_decay_leaves:'2k',winter_leaves:'2k',leafy_grass:'2k',roots:'2k',mud_forest:'2k',
  rocky_gravel:'2k',gravel:'2k',leaf_scattered_gravel:'2k',snow_floor:'2k',
  cliff_side:'4k',rock_face_04:'4k',rock_wall_02:'4k',rock_wall_05:'2k',mossy_rock:'4k',lichen_rock:'2k',rock_pitted_mossy:'2k',rock_04:'2k',mossy_sandstone:'2k',aerial_rocks_02:'2k',
  bark_brown_01:'2k',bark_brown_02:'2k',pine_bark:'2k',knotted_pine_bark:'2k',trident_maple_bark:'2k',jolcham_oak_bark_01:'2k',japanese_zelkova_bark:'2k',
    // buildings, walls, metal
  exterior_wall_cladding_02:'2k',exterior_wall_cladding_03:'2k',distressed_painted_planks:'2k',blue_painted_planks:'2k',black_painted_planks:'2k',raw_plank_wall:'2k',green_rough_planks:'2k',old_planks_02:'2k',
  roof_slates_02:'2k',roof_slates_03:'2k',roof_09:'2k',corrugated_iron_02:'2k',box_profile_metal_sheet:'2k',bitumen:'2k',
  brick_wall_04:'2k',brick_wall_10:'2k',painted_brick:'2k',concrete_block_wall:'2k',brushed_concrete:'2k',painted_concrete:'2k',
  stacked_stone_wall:'2k',old_stone_wall:'2k',mossy_stone_wall:'2k',rustic_stone_wall:'2k',stone_wall_04:'2k',
  rusty_metal_02:'2k',rust_coarse_01:'2k',metal_plate:'2k',green_metal_rust:'2k',
  bark_willow:'2k',bark_platanus:'2k',tree_bark_03:'2k',sakura_bark:'2k',japanese_sycamore:'2k',moss_wood:'2k'
}
export const models={
  boulder_01:'2k',rock_07:'2k',rock_09:'2k',rock_moss_set_01:'2k',rock_moss_set_02:'2k',namaqualand_boulder_02:'2k',namaqualand_cliff_01:'2k',mountainside:'2k',
  tree_stump_01:'2k',tree_stump_02:'2k',dead_tree_trunk:'2k',dead_tree_trunk_02:'2k',root_cluster_01:'2k',root_cluster_02:'2k',single_root:'1k',pine_roots:'2k',
  dry_branches_medium_01:'1k',bark_debris_01:'1k',fern_02:'2k',grass_medium_01:'1k',grass_medium_02:'1k',moss_01:'1k',shrub_02:'2k',nettle_plant:'1k',
  fir_tree_01:'2k',fir_sapling:'2k',fir_sapling_medium:'2k',pine_tree_01:'2k',pine_sapling_medium:'2k',pine_sapling_small:'1k',tree_small_02:'2k'
}
const out=path.resolve('public/scan')
const exists=p=>access(p).then(()=>true,()=>false)
let bytes=0

async function grab(url,file,size){
  if(await exists(file)&&(!size||(await stat(file)).size===size)){bytes+=(await stat(file)).size;return}
  await mkdir(path.dirname(file),{recursive:true})
  for(let attempt=0;attempt<4;attempt++){
    try{
      const res=await fetch(url,{headers:{'User-Agent':UA}})
      if(!res.ok)throw new Error(res.status)
      const b=Buffer.from(await res.arrayBuffer())
      await writeFile(file,b)
      bytes+=b.length
      return
    }catch(e){if(attempt===3)throw new Error(url+' '+e.message);await new Promise(r=>setTimeout(r,3000*(attempt+1)))}
  }
}
const files=async id=>{
  const res=await fetch('https://api.polyhaven.com/files/'+id,{headers:{'User-Agent':UA}})
  if(!res.ok)throw new Error('no such asset '+id)
  return res.json()
}
async function texture(id,res){
  const f=await files(id),dir=path.join(out,'tex',id)
  const maps={diff:f.Diffuse,nor:f.nor_gl,arm:f.arm,disp:f.Displacement}
  const got=[]
  for(const [name,map] of Object.entries(maps)){
    const j=map?.[res]?.jpg||map?.['2k']?.jpg
    if(!j)continue
    await grab(j.url,path.join(dir,name+'.jpg'),j.size)
    got.push(name)
  }
  return got
}
async function model(id,res){
  const f=await files(id),dir=path.join(out,'model',id)
  const g=f.gltf?.[res]?.gltf||f.gltf?.['2k']?.gltf||f.gltf?.['1k']?.gltf
  if(!g)throw new Error('no glTF')
  await grab(g.url,path.join(dir,id+'.gltf'),g.size)
  for(const [rel,inc] of Object.entries(g.include||{}))await grab(inc.url,path.join(dir,rel),inc.size)
  // Leaf cards: the transparency map is a separate file the glTF does not reference.
  const a=f.Alpha?.[res]?.png||f.Alpha?.['2k']?.png||f.Alpha?.['1k']?.png
  if(a)await grab(a.url,path.join(dir,'textures',id+'_alpha.png'),a.size)
  return Object.keys(g.include||{}).length+1
}

const only=process.argv.slice(2)
const manifest={source:'https://polyhaven.com',licence:'CC0 1.0',textures:{},models:{}}
for(const [id,res] of Object.entries(textures)){
  if(only.length&&!only.includes(id))continue
  try{manifest.textures[id]={res,maps:await texture(id,res)};process.stdout.write('t')}catch(e){console.log('\nFAILED texture',id,e.message)}
}
for(const [id,res] of Object.entries(models)){
  if(only.length&&!only.includes(id))continue
  try{manifest.models[id]={res,files:await model(id,res)};process.stdout.write('m')}catch(e){console.log('\nFAILED model',id,e.message)}
}
if(!only.length)await writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,1))
console.log(`\n${Object.keys(manifest.textures).length} textures, ${Object.keys(manifest.models).length} models, ${(bytes/1048576).toFixed(0)} MB in public/scan`)
