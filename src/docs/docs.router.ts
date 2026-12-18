import { fileURLToPath } from "node:url";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";

export const DOCS_PATH = "/docs";

// Passed as `root`, so that a dot directory above the project (such as
// .claude/worktrees) does not make sendFile answer 404.
const openApiDir = fileURLToPath(new URL("../../docs/", import.meta.url));

// The generated page links its assets with relative paths ("./swagger-ui.css"),
// which break at /docs without a trailing slash. The base element fixes them.
const page = swaggerUi
  .generateHTML(undefined, {
    swaggerUrl: `${DOCS_PATH}/openapi.yaml`,
    customSiteTitle: "mediateka-api docs",
  })
  .replace("<head>", `<head>\n  <base href="${DOCS_PATH}/">`);

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.type("application/yaml").sendFile("openapi.yaml", { root: openApiDir });
});
docsRouter.get("/", (_req, res) => {
  res.type("html").send(page);
});
docsRouter.use(swaggerUi.serve);
