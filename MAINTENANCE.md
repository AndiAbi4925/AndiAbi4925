# Profile maintenance

- The root README is the public GitHub profile. Visual assets are stored in this repository.
- **Refresh profile arcade** runs every 12 hours and can be started manually in Actions. The pinned npm dependency is the open-source [Arcade Contribution Graph](https://github.com/abozanona/pacman-contribution-graph). The generator uses the workflow's repository-scoped token and does not use the upstream leaderboard action.
- Stats reflect the contribution calendar visible to the workflow and public, non-fork repositories. They do not represent time tracked or all private work. The visitor badge is an external image-request counter, not unique visitors.
- To add Spotify Now Playing, the account owner can connect at [Spotify GitHub Profile](https://spotify-github-profile.kittinanx.com/api/login) and insert its authorized embed Markdown in the root README. Do not commit account credentials, access tokens, or refresh tokens.
- To run a **local fixture test** using synthetic data, run `npm ci --ignore-scripts` then `npm run generate -- --fixture`. The fixture overwrites local generated images; never commit fixture data.
