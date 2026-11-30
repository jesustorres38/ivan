const lintStagedConfig = {
  "*.{js,mjs,cjs,jsx,ts,tsx}": [
    "eslint --fix --max-warnings=0 --no-warn-ignored",
    "prettier --write",
  ],
  "*.{css,json,jsonc,yml,yaml}": "prettier --write",
};

export default lintStagedConfig;
