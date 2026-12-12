/*
 * Merged into pcf-scripts' webpack config (featureconfig.json turns it on),
 * as the board control's is (pcf/ChronaSchedulerBoard/webpack.config.js).
 * The control bundles the Fluent icons the setup page uses; their styling
 * library's ES module build imports "react/jsx-runtime" without a file
 * extension. React 16.14 has no exports map, so webpack's strict ES module
 * resolution does not find it beside that library and takes another React's
 * from the repository root instead. Loose resolution for .js modules finds
 * the React 16.14 one the control is built against.
 */
module.exports = {
  module: {
    rules: [{ resolve: { fullySpecified: false }, test: /\.m?js$/ }],
  },
};
