/*
 * Leaflet's ES module build. The package's main file is its UMD build, which always writes itself to `window.L`
 * ("Always export us to window global"); a board is one of several controls on a page and keeps no global, so the
 * board imports the ES build, which writes none. Its types are the package's own.
 */
declare module "leaflet/dist/leaflet-src.esm.js" {
  export * from "leaflet";
}
