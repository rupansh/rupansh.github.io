{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

{
  packages = [
    pkgs.uv
  ];

  # Opt-in 3D asset editing profile (`devenv -P blender shell`) so CI builds stay lean.
  profiles.blender.module = {
    packages = [
      pkgs.blender
    ];
  };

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
    "cf".exec = "pnpm exec cf \"$@\"";
  };
}
