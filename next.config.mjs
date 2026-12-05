import {mkdirSync} from "node:fs";
import {join} from "node:path";

export default {
  compiler: {
    // Avoid concurrent recursive mkdir failures during Windows prerendering.
    runAfterProductionCompile({distDir}) {
      if (process.platform !== "win32") return;
      for (const route of ["_not-found", "_global-error"]) {
        mkdirSync(join(distDir, "server", "app", route + ".segments", route), {recursive:true});
      }
    },
  },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};
