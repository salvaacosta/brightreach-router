// server.js
const express = require("express");
const bodyParser = require("body-parser");
const { enrichByEmail } = require("./logic");
const { faker } = require("@faker-js/faker");

const app = express();

// Configuración básica
const PORT = process.env.PORT || 3000;
const EXPECTED_API_KEY = process.env.APOLLO_MOCK_API_KEY || "fake_api_key";

app.use(bodyParser.json());

// Log every request
app.use((req, res, next) => {
  console.log(`[Apollo Mock] ${req.method} ${req.url} from ${req.ip}`);
  console.log('Body:', JSON.stringify(req.body));
  next();
});

// Healthcheck simple para probar que el servidor responde
app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "brightreach-apollo-mock" });
});

// Endpoint principal: POST /v1/people/enrich
app.post("/v1/people/enrich", (req, res) => {
  const { api_key, email, domain } = req.body || {};

  // 1) Validar API key
  if (!api_key || api_key !== EXPECTED_API_KEY) {
    return res.status(401).json({
      error: "invalid_api_key",
      message: "The provided API key is invalid.",
    });
  }

  // 2) Validar email
  if (!email) {
    return res.status(400).json({
      error: "missing_email",
      message: "The 'email' field is required.",
    });
  }

  try {
    // 3) Buscar datos de enriquecimiento
    let enrichment = enrichByEmail(email);

    if (!enrichment) {
      // Robust Realism:
      // If the email is unknown, we generally return 404 (Not Found).
      // However, to allow "Unlimited Load Testing" with positive results,
      // we only use Faker if the email ends in specific test domains.
      const isTestDomain = email.endsWith(".test") || email.endsWith(".example");

      if (isTestDomain) {
        console.log(`[Apollo Mock] Generating synthetic data for test domain: ${email}`);
        enrichment = {
          person: {
            email: email,
            name: faker.person.fullName(),
            first_name: faker.person.firstName(),
            last_name: faker.person.lastName(),
            linkedin_url: `https://linkedin.com/in/${faker.lorem.slug()}`,
            phone: faker.phone.number(),
            employment: {
              name: faker.company.name(),
              domain: faker.internet.domainName(),
              title: faker.person.jobTitle(),
              seniority: "manager"
            }
          },
          organization: {
            name: faker.company.name(),
            domain: domain || faker.internet.domainName(),
            industry: faker.company.buzzNoun(),
            annual_revenue: faker.finance.amount(1000000, 100000000, 0),
            employees: faker.number.int({ min: 10, max: 5000 }),
          }
        };
      } else {
        // Realism: Unknown email -> 404
        return res.status(404).json({
          error: "not_found",
          message: "No enrichment data found for the given email.",
        });
      }
    }

    // 4) Opcional: validar que domain coincida (más realista)
    if (domain && enrichment.organization && enrichment.organization.domain) {
      const storedDomain = enrichment.organization.domain.toLowerCase();
      const requestedDomain = String(domain).toLowerCase();

      if (storedDomain !== requestedDomain) {
        return res.status(404).json({
          error: "not_found",
          message:
            "Enrichment found for email, but domain does not match the stored organization.",
        });
      }
    }

    // 5) Devolver respuesta estilo Apollo
    return res.status(200).json({
      person: enrichment.person,
      organization: enrichment.organization,
    });
  } catch (err) {
    console.error("Error in /v1/people/enrich:", err);
    return res.status(500).json({
      error: "internal_error",
      message: "Unexpected error in apollo mock service.",
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`BrightReach Apollo Mock API running on port ${PORT}`);
});
