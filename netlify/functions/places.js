// Netlify Function: Places proxy
// Securely fetch Google Place Details (reviews) server-side and return JSON with CORS.
// - Set GOOGLE_API_KEY in Netlify env vars (server-restricted key)
// - Local dev: create a .env with GOOGLE_API_KEY=... and run `netlify dev`

export async function handler(event) {
  // Handle CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(), body: "" };
  }
  try {
    const placeId = event.queryStringParameters?.placeId;
    const version = event.queryStringParameters?.version || "v0"; // v0 (Places Web Service) or v1 (new Places API)

    if (!placeId) {
      return json(400, { error: "Missing placeId" });
    }

    const API_KEY = process.env.GOOGLE_API_KEY;
    console.log("[places] Env check GOOGLE_API_KEY present:", Boolean(API_KEY), "len:", API_KEY?.length || 0);
    if (!API_KEY) {
      return json(500, { error: "Missing GOOGLE_API_KEY server env var" });
    }

    let url;
    let fetchInit = {};

    if (version === "v1") {
      // New Places API (v1)
      const fields = [
        "reviews",
        "rating",
        "userRatingCount"
      ].join(",");
      url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?fields=${encodeURIComponent(fields)}`;
      fetchInit = {
        headers: {
          "X-Goog-Api-Key": API_KEY,
        },
      };
    } else {
      // Legacy Web Service (v0)
      const fields = [
        "rating",
        "user_ratings_total",
        "reviews",
      ].join(",");
      url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=${encodeURIComponent(fields)}&key=${API_KEY}`;
    }

    const r = await fetch(url, fetchInit);
    const text = await r.text();

    // Surface upstream errors with their status for easier debugging
    if (!r.ok) {
      console.error("[places] Upstream error", r.status, r.statusText, text);
      return {
        statusCode: r.status,
        headers: corsHeaders({ contentType: true }),
        body: text || JSON.stringify({ error: r.statusText }),
      };
    }

    // Pass through raw JSON (don't parse to avoid altering shapes)
    return {
      statusCode: 200,
      headers: corsHeaders({ contentType: true }),
      body: text,
    };
  } catch (err) {
    console.error("[places] Function error:", err);
    return json(500, { error: String(err?.message || err) });
  }
}

function json(statusCode, body) {
  return {
    statusCode,
    headers: corsHeaders({ contentType: true }),
    body: JSON.stringify(body),
  };
}

function corsHeaders({ contentType } = {}) {
  const h = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  if (contentType) h["Content-Type"] = "application/json";
  return h;
}
