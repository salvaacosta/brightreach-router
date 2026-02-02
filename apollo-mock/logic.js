// logic.js
const fs = require("fs");
const path = require("path");

let enrichmentByEmailCache = null;

/**
 * Carga el archivo JSON de forma perezosa (lazy) y lo cachea en memoria.
 */
function loadEnrichmentData() {
  if (enrichmentByEmailCache) {
    return enrichmentByEmailCache;
  }

  const filePath = path.join(__dirname, "data", "apollo_enrichment_by_email.json");

  if (!fs.existsSync(filePath)) {
    console.warn(
      "[apollo_enrichment_by_email.json] not found. Using empty dataset."
    );
    enrichmentByEmailCache = {};
    return enrichmentByEmailCache;
  }

  const raw = fs.readFileSync(filePath, "utf8");

  try {
    const data = JSON.parse(raw);
    // data debe ser un objeto: { "email1@...": { person, organization }, ... }
    enrichmentByEmailCache = data;
    return enrichmentByEmailCache;
  } catch (err) {
    console.error("Error parsing apollo_enrichment_by_email.json:", err);
    enrichmentByEmailCache = {};
    return enrichmentByEmailCache;
  }
}

/**
 * Busca un lead enriquecido por email.
 * @param {string} email
 * @returns {{ person: object, organization: object } | null}
 */
function enrichByEmail(email) {
  const data = loadEnrichmentData();

  const normalizedEmail = String(email).trim().toLowerCase();

  // Claves del JSON deben estar en minúsculas para asegurar match.
  const record = data[normalizedEmail] || data[email];

  if (!record) {
    return null;
  }

  return record;
}

module.exports = {
  enrichByEmail,
};
