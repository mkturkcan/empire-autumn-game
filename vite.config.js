// Keep the dev server's file watcher out of the big generated folders: watching
// export/ while the USD exporter writes into it crashes the server (EBUSY).
export default {
  server:{watch:{ignored:['**/export/**','**/temp/**','**/_ref/**','**/public/scan/**','**/play/**','**/dist/**','**/docs/**']}}
}
