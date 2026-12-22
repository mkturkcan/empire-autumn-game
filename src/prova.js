// (temporary) The new crowns are live on every real road. ?rami=<folder> takes
// the pictures of temp/trees/<folder> instead, to try out an atlas; ?rami=0 shows the
// trees of the day before, to compare pictures and milliseconds.
const t=typeof location!=='undefined'&&/[?&]rami=(\w+)/.exec(location.search)
export const prova=!(t&&t[1]==='0')
export const cartella=t&&t[1]!=='1'?'temp/trees/'+(prova?t[1]:'old')+'/':'surface/'
