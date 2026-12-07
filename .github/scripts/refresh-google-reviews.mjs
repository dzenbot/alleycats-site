import { writeFile } from "node:fs/promises";

const apiKey = process.env.GOOGLE_PLACES_API_KEY;
if (!apiKey) {
  throw new Error("Set the GOOGLE_PLACES_API_KEY repository secret.");
}

const placeId = process.env.GOOGLE_PLACE_ID?.trim();
if (!placeId) {
  throw new Error("Set the GOOGLE_PLACE_ID repository secret.");
}
const fields = [
  "rating",
  "userRatingCount",
  "reviews.text",
  "reviews.rating",
  "reviews.relativePublishTimeDescription",
  "reviews.googleMapsUri",
  "reviews.authorAttribution.displayName",
  "reviews.authorAttribution.photoUri",
];

const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
  headers: {
    "X-Goog-Api-Key": apiKey,
    "X-Goog-FieldMask": fields.join(","),
  },
  signal: AbortSignal.timeout(15000),
});

if (!response.ok) {
  throw new Error(`Places API request failed (HTTP ${response.status}).`);
}

const place = await response.json();
const reviews = (place.reviews ?? [])
  .filter((review) => review.text?.text && review.rating >= 4)
  .sort((first, second) => second.rating - first.rating)
  .slice(0, 5)
  .map((review) => ({
    text: review.text.text,
    rating: review.rating,
    relativePublishTimeDescription: review.relativePublishTimeDescription,
    googleMapsURI: review.googleMapsUri,
    authorAttribution: {
      displayName: review.authorAttribution?.displayName,
      photoURI: review.authorAttribution?.photoUri,
    },
  }));

if (!reviews.length) {
  throw new Error("Google returned no eligible reviews. The previous JSON was kept.");
}

const output = { rating: place.rating, userRatingCount: place.userRatingCount, reviews };
await writeFile(
  new URL("../../docs/data/google-reviews.json", import.meta.url),
  JSON.stringify(output, null, 2) + "\n",
);
