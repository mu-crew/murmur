{
  description = "murmur: Agent state across every machine you work on, in one view.";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { self, nixpkgs }:
    let
      packageJson = builtins.fromJSON (builtins.readFile ./package.json);

      murmur-package =
        {
          lib,
          buildNpmPackage,
          nodejs_26,
          python3,
        }:
        buildNpmPackage {
          pname = "murmur";
          version = packageJson.version;

          nodejs = nodejs_26;

          src = lib.fileset.toSource {
            root = ./.;
            fileset = lib.fileset.unions [
              ./src
              ./scripts
              ./docs/dash.png
              ./docs/setup.md
              ./docs/VOCABULARY.md
              ./package.json
              ./package-lock.json
              ./tsconfig.json
              ./tsup.config.ts
              ./README.md
              ./ARCHITECTURE.md
              ./CHANGELOG.md
              ./SSH.md
            ];
          };

          npmDepsFetcherVersion = 2;
          npmDepsHash = "sha256-pz5cqdjI/UJOEchXjmm4jXM3Ylv48HxGcryJRV73szM=";

          nativeBuildInputs = [ python3 ];

          meta = {
            description = "Agent state across every machine you work on, in one view";
            homepage = "https://github.com/mu-crew/murmur";
            license = lib.licenses.mit;
            mainProgram = "murmur";
            platforms = lib.platforms.unix;
          };
        };

      inherit (nixpkgs) lib;
      systems = lib.systems.flakeExposed;
      forAllSystems = lib.genAttrs systems;
      nixpkgsFor = forAllSystems (system: nixpkgs.legacyPackages.${system});
    in
    {
      checks = forAllSystems (system: {
        inherit (self.packages.${system}) murmur;
      });

      devShells = forAllSystems (
        system:
        let
          pkgs = nixpkgsFor.${system};
        in
        {
          default = pkgs.mkShell {
            packages = [
              pkgs.nodejs_26
              pkgs.git
              pkgs.tmux
              pkgs.zsh
              pkgs.python3
            ];
          };
        }
      );

      formatter = forAllSystems (system: nixpkgsFor.${system}.nixfmt);

      packages = forAllSystems (
        system:
        let
          murmur = nixpkgsFor.${system}.callPackage murmur-package { };
        in
        {
          inherit murmur;
          default = murmur;
        }
      );

      overlays.default = final: _: {
        murmur = final.callPackage murmur-package { };
      };
    };
}
