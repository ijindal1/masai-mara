// Return the main thread to the browser between chunks of deterministic
// scene construction. A microtask alone would still block input and paint.
export function yieldToBrowser(){
  return globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
}
