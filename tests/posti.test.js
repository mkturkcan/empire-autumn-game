import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
// No post, pole, lamp, sign, hydrant, mailbox or marker stands on pavement:
// not on the road, a lot, a pull-off, a side street, a drive or a forecourt.
// One process per road builds the houses and places and looks under each foot.
for(const id of ['ny23a','ny9n','ny86','ny73','ny218','whiteface'])test('posts beside the pavement of '+id,()=>{
  const r=JSON.parse(execFileSync(process.execPath,['tests/posti-check.mjs',id],{encoding:'utf8',maxBuffer:1e8}).trim().split('\n').pop())
  // (no reference markers where the log mile of the county line is not known: ny86, ny9n)
  assert.ok(r.posts>150&&r.signs>30&&(r.markers>15||/ny86|ny9n/.test(id)),`posts found: ${r.posts} posts, ${r.signs} signs, ${r.markers} markers`)
  assert.equal(r.on,0,'posts on pavement: '+r.where.join('; '))
})
