import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync, gunzipSync } from "node:zlib";

const header = Buffer.from("CASCA001");
const nonceSize = 12;
const tagSize = 16;
const maxDecodedSize = 5 * 1024 * 1024;
const paidModule = /^(?:0[2-9]|[12][0-9]|30)\.json$/;
const contentDirectory = fileURLToPath(new URL("../content/", import.meta.url));
const packageFile = join(contentDirectory, "premium.enc");

function cipherKey(value) {
  if (!/^[\da-f]{64}$/i.test(value ?? "")) {
    throw new Error("CHESS_COURSE_KEY must be a 32-byte key encoded as 64 hex digits.");
  }
  return Buffer.from(value, "hex");
}

function validateModules(modules) {
  if (!modules || typeof modules !== "object" || Array.isArray(modules) || !Object.keys(modules).length) {
    throw new Error("The premium course package contains no modules.");
  }
  for (const [filename, source] of Object.entries(modules)) {
    if (!paidModule.test(filename) || typeof source !== "string") {
      throw new Error("Invalid premium module entry.");
    }
    const lessons = JSON.parse(source.replace(/^\uFEFF/, ""));
    if (!Array.isArray(lessons) || !lessons.length) {
      throw new Error("A premium module is empty or invalid.");
    }
  }
}

export function packCourse(modules, key) {
  validateModules(modules);
  const nonce = randomBytes(nonceSize);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(key), nonce, { authTagLength: tagSize });
  cipher.setAAD(header);
  const data = gzipSync(JSON.stringify(modules), { level: 9 });
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([header, nonce, cipher.getAuthTag(), ciphertext]);
}

export function unpackCourse(packageBytes, key) {
  const nonceStart = header.length;
  const tagStart = nonceStart + nonceSize;
  const dataStart = tagStart + tagSize;
  if (packageBytes.length <= dataStart || !packageBytes.subarray(0, nonceStart).equals(header)) {
    throw new Error("Invalid premium course package.");
  }
  const cipher = createDecipheriv("aes-256-gcm", cipherKey(key), packageBytes.subarray(nonceStart, tagStart), {
    authTagLength: tagSize,
  });
  cipher.setAAD(header);
  cipher.setAuthTag(packageBytes.subarray(tagStart, dataStart));

  let compressed;
  try {
    compressed = Buffer.concat([cipher.update(packageBytes.subarray(dataStart)), cipher.final()]);
  } catch {
    throw new Error("Could not verify the premium course package. Check CHESS_COURSE_KEY.");
  }
  const modules = JSON.parse(gunzipSync(compressed, { maxOutputLength: maxDecodedSize }));
  validateModules(modules);
  return modules;
}

export function readPremiumModules(directory) {
  return Object.fromEntries(readdirSync(directory).filter(name => paidModule.test(name)).sort().map(name => [
    name,
    readFileSync(join(directory, name), "utf8"),
  ]));
}

// Workshop numbers follow the original course. Keep both archives independent
// so a content update never rewrites an existing paid module or its IDs.
const workshopsFile = join(contentDirectory, "workshops-pro.json");
const workshopsPack = join(contentDirectory, "workshops-pro.enc");
function prepareWorkshops() {
  const key = process.env.CHESS_WORKSHOPS_KEY;
  if (!key && process.env.VERCEL_ENV !== "production") return;
  if (!key) throw Error("Set CHESS_WORKSHOPS_KEY for the additional PRO lessons.");
  const parts = unpackCourse(readFileSync(workshopsPack), key);
  const rows = Object.fromEntries(Object.entries(parts).map(([name,value]) => [
    Number(name.slice(0,2)), JSON.parse(value),
  ]));
  if (existsSync(workshopsFile) &&
      JSON.stringify(JSON.parse(readFileSync(workshopsFile, "utf8"))) !== JSON.stringify(rows)) {
    throw Error("Repack local PRO workshops before preparing this build.");
  }
  writeFileSync(workshopsFile, JSON.stringify(rows, null, 2));
}

function prepareCourse() {
  if (!existsSync(packageFile)) return;
  const key = process.env.CHESS_COURSE_KEY;
  if (!key) {
    if (process.env.VERCEL_ENV === "production") {
      throw new Error("Set CHESS_COURSE_KEY for the production deployment of the premium course.");
    }
    console.log("Building the free edition. Load the premium modules locally to work on those lessons.");
    return;
  }

  const modules = unpackCourse(readFileSync(packageFile), key);
  for (const [filename, source] of Object.entries(modules)) {
    const target = join(contentDirectory, filename);
    if (existsSync(target) && readFileSync(target, "utf8") !== source) {
      throw new Error("A local premium module has changed. Back it up or repack the course before preparing the build.");
    }
  }
  for (const [filename, source] of Object.entries(modules)) {
    writeFileSync(join(contentDirectory, filename), source, "utf8");
  }
  console.log("Premium course prepared: " + Object.keys(modules).length + " modules.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command = "prepare", source = contentDirectory] = process.argv.slice(2);
  if (command === "prepare") {
    prepareCourse();
    prepareWorkshops();
  } else if (command === "pack-workshops") {
    const rows = JSON.parse(readFileSync(workshopsFile, "utf8"));
    const modules = Object.fromEntries(Object.entries(rows).map(([n,units]) => [
      n.padStart(2, "0") + ".json", JSON.stringify(units),
    ]));
    writeFileSync(workshopsPack, packCourse(modules, process.env.CHESS_WORKSHOPS_KEY));
  }
  else if (command === "pack") {
    const modules = readPremiumModules(source);
    writeFileSync(packageFile, packCourse(modules, process.env.CHESS_COURSE_KEY));
    console.log("Premium course packaged: " + Object.keys(modules).length + " modules.");
  } else {
    throw new Error("Use prepare, pack-workshops or pack [content-directory].");
  }
}
