/** @type {import('jest').Config} */
module.exports = {
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: "tsconfig.json",
        // Don't type-check tests for speed
        diagnostics: false,
      },
    ],
  },
  testPathIgnorePatterns: ["/node_modules/", "/android/", "/ios/"],
  setupFiles: ["<rootDir>/jest.setup.js"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
};
