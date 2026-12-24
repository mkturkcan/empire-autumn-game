// Numbers that stand as text in the files of the roads, as bytes. (Letter by letter through a little function every megabyte of them took forty milliseconds, in the page
// and in each of its workers, and many times its size in memory. Newer browsers can do it by themselves.)
export function base64(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<b.length;i++)b[i]=t.charCodeAt(i)
  return b
}
