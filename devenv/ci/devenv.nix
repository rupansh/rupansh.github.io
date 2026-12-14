{ ... }:

{
  languages.javascript = {
    enable = true;
    pnpm.enable = true;
  };

  scripts = {
    "check-all".exec = "pnpm run check";
    "cf".exec = "pnpm exec cf \"$@\"";
  };
}
