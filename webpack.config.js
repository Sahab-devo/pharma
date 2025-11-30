// REVISED webpack.config.js
const path = require('path');

module.exports = {
  mode: 'production',
  entry: './src/renderer/index.jsx',
  output: {
    filename: 'renderer.bundle.js',
    path: path.resolve(__dirname, 'public'),
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
        },
      },
      // --- NEW RULE FOR CSS FILES ---
      {
        test: /\.css$/, // Matches files ending in .css
        use: [
          'style-loader', // 2. Inject CSS into DOM
          'css-loader',   // 1. Turns CSS into commonjs modules
        ],
      },
      // -------------------------------
    ],
  },
  resolve: {
    extensions: ['.js', '.jsx'],
  },
};