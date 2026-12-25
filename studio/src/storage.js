// Keep safari saves separate from the older build and private design preview.
// The callers can continue in memory if the browser refuses local storage.
const prefix='mara.v2.';
export const tripStorage={
  getItem(key){return localStorage.getItem(prefix+key)},
  setItem(key,value){localStorage.setItem(prefix+key,value)},
  removeItem(key){localStorage.removeItem(prefix+key)}
};
