const fs = require("node:fs");
const path = require("node:path");

/*
 * The global the platform's Fluent 9 library is loaded as, read from
 * pcf-scripts' own table, so a new alias follows the tooling.
 */
function fluentPlatformAlias() {
  const table = JSON.parse(
    fs.readFileSync(
      path.join(path.dirname(require.resolve("pcf-scripts/package.json")), "PlatformLibraryVersions.json"),
      "utf8",
    ),
  );
  const entry = table.fluent.find((candidate) => candidate.minVersion.startsWith("9."));
  if (!entry) {
    throw new Error("pcf-scripts lists no Fluent 9 platform library");
  }
  return entry.libAlias;
}

/*
 * Merged into pcf-scripts' webpack config (featureconfig.json turns it on).
 * The ES module builds of Fluent's calendar and icons import
 * "react/jsx-runtime" without a file extension; React 16.14 has no exports
 * map, so webpack's strict ES module resolution cannot find it. Loose
 * resolution for .js modules lets the bundle take those ES builds, which
 * tree-shake to the icons the toolbar uses.
 */
/*
 * The notices of the map libraries the bundle carries (Leaflet, BSD-2; protomaps-leaflet, its basemaps and PMTiles,
 * BSD-3): their licences ask that a binary carries the copyright notice, the conditions and the disclaimer. The
 * build's loaders drop the libraries' own header comments, so the notices are kept in THIRD_PARTY_NOTICES.txt and
 * written here into the control's licence file (bundle.js.LICENSE.txt, which a production build makes for React's).
 * A production build with no licence file to add them to makes one: the notices never ship missing.
 */
const NOTICES = fs.readFileSync(path.join(__dirname, "THIRD_PARTY_NOTICES.txt"), "utf8");
class ThirdPartyNotices {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap("ThirdPartyNotices", (compilation) => {
      const { Compilation, sources } = compiler.webpack;
      compilation.hooks.processAssets.tap({ name: "ThirdPartyNotices", stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE }, (assets) => {
        const files = Object.keys(assets).filter((name) => name.endsWith(".LICENSE.txt"));
        for (const name of files) {
          compilation.updateAsset(name, (held) => new sources.ConcatSource(held, "\n", NOTICES));
        }
        if (files.length === 0 && compiler.options.mode === "production") {
          compilation.emitAsset("bundle.js.LICENSE.txt", new sources.RawSource(NOTICES));
        }
      });
    });
  }
}

module.exports = {
  plugins: [new ThirdPartyNotices()],
  /*
   * The page keeps one shared focus manager (tabster) on the window,
   * made by the app's own Fluent. The calendar's @fluentui/react-tabster
   * bundled a newer tabster that joined it and crashed the board when
   * the date picker opened. The platform's Fluent library exports the
   * two hooks the calendar uses, so it takes them from there. An array,
   * as pcf-scripts' own platform externals are one.
   */
  externals: [{ "@fluentui/react-tabster": fluentPlatformAlias() }],
  module: {
    rules: [{ resolve: { fullySpecified: false }, test: /\.m?js$/ }],
  },
};
