import { readdir, readFile, writeFile, rename } from "node:fs/promises";

import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { SaxesParser } from "saxes";

const root = fileURLToPath(new URL("../src/lib/", import.meta.url));

const repair = process.argv.includes("--repair");

const directories = [join(root, "countries"), join(root, "states")];

const assets = {};
const errors = [];

async function findSvgFiles(directory) {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  const files = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await findSvgFiles(path)));
    } else if (entry.name.toLowerCase().endsWith(".svg")) {
      files.push(path);
    }
  }

  return files.sort();
}

function isValidSvg(content) {
  try {
    const parser = new SaxesParser({
      xmlns: true,
    });

    let rootElement;

    parser.on("opentag", (element) => {
      rootElement ??= element;
    });

    parser.on("error", (error) => {
      throw error;
    });

    parser.write(content).close();

    return (
      rootElement?.local === "svg" &&
      rootElement?.uri === "http://www.w3.org/2000/svg"
    );
  } catch {
    return false;
  }
}

async function repairSvg(path, content) {
  for (const script of content.matchAll(
    /<script\b[^>]*data-target=["']react-app\.embeddedData["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    let data;

    try {
      data = JSON.parse(script[1]);
    } catch {
      continue;
    }

    const lines = data?.payload?.blob?.rawLines;

    if (
      !Array.isArray(lines) ||
      !lines.length ||
      !lines.every((line) => typeof line === "string")
    ) {
      continue;
    }

    const svg = lines.join("\n");

    if (!isValidSvg(svg)) {
      continue;
    }

    const temporaryPath = `${path}.tmp`;

    await writeFile(temporaryPath, svg, "utf8");
    await rename(temporaryPath, path);

    return svg;
  }
  const match = content.match(
    /<div\b[^>]*\bid=["']file["'][^>]*>\s*<a\b[^>]*\bhref=["']([^"']+)["']/i,
  );

  if (!match) {
    throw new Error("Original image URL not found");
  }

  const url = new URL(
    match[1].replaceAll("&amp;", "&"),
    "https://commons.wikimedia.org",
  );

  if (
    url.protocol !== "https:" ||
    url.hostname !== "upload.wikimedia.org" ||
    !url.pathname.toLowerCase().endsWith(".svg")
  ) {
    throw new Error("Unexpected original image URL");
  }

  console.log(`Downloading ${url.href}`);

  const response = await fetch(url, {
    redirect: "error",
    headers: {
      "User-Agent":
        "svelte-svg-flags asset maintenance " +
        "(https://github.com/catielanier/svelte-svg-flags)",
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const svg = await response.text();

  if (!isValidSvg(svg)) {
    throw new Error("Downloaded content is not a valid SVG");
  }

  const temporaryPath = `${path}.tmp`;

  await writeFile(temporaryPath, svg, "utf8");
  await rename(temporaryPath, path);

  return svg;
}

for (const directory of directories) {
  const files = await findSvgFiles(directory);

  for (const file of files) {
    const key = relative(root, file).replaceAll("\\", "/").toLowerCase();

    let content = await readFile(file, "utf8");

    if (!isValidSvg(content)) {
      if (!repair) {
        errors.push(`${key}: invalid SVG`);
        continue;
      }

      try {
        content = await repairSvg(file, content);

        console.log(`Repaired ${key}`);

        await sleep(1000);
      } catch (error) {
        errors.push(`${key}: ${error.message}`);
        continue;
      }
    }

    if (Object.hasOwn(assets, key)) {
      errors.push(`${key}: duplicate asset`);
      continue;
    }

    assets[key] =
      "data:image/svg+xml;base64," +
      Buffer.from(content, "utf8").toString("base64");
  }
}

if (errors.length) {
  console.error("\nFlag asset validation failed:\n");

  for (const error of errors) {
    console.error(` - ${error}`);
  }

  process.exit(1);
}

const output = join(root, "utils", "flagAssets.ts");

await writeFile(
  output,
  `// Automatically generated. Do not edit.\n\n` +
    `export const flagAssets: Readonly<Partial<Record<string, string>>> = ` +
    `Object.freeze(${JSON.stringify(assets, null, 2)});\n`,
  "utf8",
);

console.log(`\nGenerated ${Object.keys(assets).length} flag assets.`);
