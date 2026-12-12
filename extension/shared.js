// Names for everything the extension adds to a LinkedIn page (a style element and a
// few attributes). They are made up fresh on every page load, so no fixed name or id
// on the page gives the extension away. Only the extension's own scripts can see this.
globalThis.MSR = (() => {
  const key = "x" + Math.random().toString(36).slice(2, 9);
  return {
    style: `${key}-s`,
    draftStyle: `${key}-d`,
    attr: (name) => `data-${key}-${name}`,
  };
})();
