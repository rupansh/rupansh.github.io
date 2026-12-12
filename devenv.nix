{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

{
  languages.javascript = {
    enable = true;
    pnpm.enable = true;
  };

  git-hooks.hooks = {
    eslint = {
      enable = true;
      name = "eslint";
      entry = "pnpm exec eslint --max-warnings=0";
      files = "\\.(ts|tsx|js|jsx|mjs|cjs)$";
      types = [ "file" ];
    };
    prettier = {
      enable = true;
      name = "prettier";
      entry = "pnpm exec prettier --check --ignore-unknown";
      types = [ "file" ];
    };
  };

  scripts = {
    "check-all".exec = "pnpm run check";
  };
}
