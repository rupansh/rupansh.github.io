{
  pkgs,
  inputs,
  ...
}:

let
  blenderMcpExtensions = pkgs.runCommand "blender-mcp-extensions" { } ''
    mkdir -p "$out/system/mcp"
    cp -r "${inputs.blender-mcp}/addon/blender_mcp_addon/." "$out/system/mcp/"
  '';

  blenderMcpScripts = pkgs.writeTextDir "startup/enable_blender_mcp.py" ''
    import bpy


    def register():
        prefs = bpy.context.preferences
        addons = prefs.addons
        if not any(
            addon.module in ("bl_ext.system.mcp", "bl_ext.user_default.mcp")
            for addon in addons
        ):
            was_dirty = prefs.is_dirty
            addon = addons.new()
            addon.module = "bl_ext.system.mcp"
            prefs.is_dirty = was_dirty


    def unregister():
        pass
  '';

  blenderWithMcp = pkgs.symlinkJoin {
    name = "blender-with-mcp-${pkgs.blender.version}";
    paths = [ pkgs.blender ];
    nativeBuildInputs = [ pkgs.makeWrapper ];
    postBuild = ''
      rm "$out/bin/blender"
      makeWrapper "${pkgs.blender}/bin/blender" "$out/bin/blender" \
        --set-default BLENDER_SYSTEM_EXTENSIONS "${blenderMcpExtensions}" \
        --prefix BLENDER_SYSTEM_SCRIPTS : "${blenderMcpScripts}" \
        --add-flags "--online-mode"
    '';
  };
in
{
  imports = [
    ./devenv/ci/devenv.nix
  ];

  packages = [
    pkgs.uv
    blenderWithMcp
  ];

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
}
