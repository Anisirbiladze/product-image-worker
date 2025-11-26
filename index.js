import express from "express";
import fetch from "node-fetch";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json());

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SERPAPI_API_KEY = process.env.SERPAPI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SERPAPI_API_KEY) {
  console.error("Missing env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SERPAPI_API_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

app.post("/product-image", async (req, res) => {
  const { tutorialProductId, name, brand, category } = req.body || {};
  if (!tutorialProductId || !name) {
    return res.status(400).json({ error: "tutorialProductId and name are required" });
  }

  try {
    const queryParts = [brand, name, category, "makeup product photo"].filter(Boolean);
    const q = queryParts.join(" ");

    const serpUrl = new URL("https://serpapi.com/search.json");
    serpUrl.searchParams.set("engine", "google_images");
    serpUrl.searchParams.set("q", q);
    serpUrl.searchParams.set("api_key", SERPAPI_API_KEY);

    const serpRes = await fetch(serpUrl.toString());
    if (!serpRes.ok) {
      console.error("SerpAPI error", serpRes.status, serpRes.statusText);
      return res.status(500).json({ error: "SerpAPI request failed" });
    }

    const serpData = await serpRes.json();
    const images = serpData.images_results || [];
    const best = images[0];

    const imageUrl = best?.original ?? best?.thumbnail ?? null;
    if (!imageUrl) {
      console.log("No image found for", q);
      return res.json({ ok: true, imageUrl: null });
    }

    const { error: updateError } = await supabase
      .from("tutorial_products")
      .update({ image_url: imageUrl })
      .eq("id", tutorialProductId);

    if (updateError) {
      console.error("Supabase update error", updateError.message);
      return res.status(500).json({ error: "Failed to update tutorial_products" });
    }

    return res.json({ ok: true, imageUrl });
  } catch (e) {
    console.error("product-image error", e);
    return res.status(500).json({ error: "Unexpected error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`product-image-worker listening on ${PORT}`);
});
