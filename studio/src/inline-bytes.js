// The offline edition embeds the terrain, light probes and cast. Avoid
// allocating an intermediate array of boxed numbers on older browsers.
export function bytes(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
  const text=atob(s),u=new Uint8Array(text.length);
  for(let j=0;j<text.length;j++)u[j]=text.charCodeAt(j);
  return u;
}

