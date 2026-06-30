import fs from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";
import { config } from "../lib/config";
import { sanitizeMedicalCopy } from "../lib/safety";
import { PHOTO_OBSERVATION_PROMPT, photoObservationPromptText, promptTrace } from "../lib/promptVersions";

interface ObservationInput {
  imagePath: string;
  skinZoneName: string;
  userNote?: string | null;
  medicalSourceIds: string[];
}

const fallbackObservation = (summary: string, medicalSourceIds: string[]) => ({
  model: "local-fallback",
  ...promptTrace(PHOTO_OBSERVATION_PROMPT),
  drynessLevel: "unknown",
  textureLevel: "unknown",
  discolorationLevel: "unknown",
  inflammationColorChangeLevel: "unknown",
  excoriationSignsLevel: "unknown",
  lichenifiedTextureLevel: "unknown",
  affectedAreaSize: "unknown",
  imageQuality: "unknown",
  summary,
  evidenceBasis: "visual_tracking_adapted_from_easi_concepts",
  medicalSourceIds,
  confidence: "low",
  safetyFlag: "none",
  rawJson: { fallback: true, summary }
});

function contentTypeFor(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "image/jpeg";
}

function parseObservation(text: string, medicalSourceIds: string[]) {
  const parsed = JSON.parse(text);
  const safeSummary = sanitizeMedicalCopy(String(parsed.summary ?? "Photo observation saved for future comparison."));

  return {
    model: config.openaiModel,
    ...promptTrace(PHOTO_OBSERVATION_PROMPT),
    drynessLevel: parsed.drynessLevel ?? "unknown",
    textureLevel: parsed.textureLevel ?? "unknown",
    discolorationLevel: parsed.discolorationLevel ?? "unknown",
    inflammationColorChangeLevel: parsed.inflammationColorChangeLevel ?? "unknown",
    excoriationSignsLevel: parsed.excoriationSignsLevel ?? "unknown",
    lichenifiedTextureLevel: parsed.lichenifiedTextureLevel ?? "unknown",
    affectedAreaSize: parsed.affectedAreaSize ?? "unknown",
    imageQuality: parsed.imageQuality ?? "unknown",
    summary: safeSummary,
    evidenceBasis: "visual_tracking_adapted_from_easi_concepts",
    medicalSourceIds,
    confidence: parsed.confidence ?? "low",
    safetyFlag: parsed.safetyFlag ?? "none",
    rawJson: parsed
  };
}

export async function generatePhotoObservation(input: ObservationInput) {
  if (!config.openaiApiKey) {
    return fallbackObservation(
      "Photo saved. Add a few more photos in similar lighting to make future comparisons more useful.",
      input.medicalSourceIds
    );
  }

  try {
    const imageBuffer = await fs.readFile(input.imagePath);
    const imageBase64 = imageBuffer.toString("base64");
    const dataUrl = `data:${contentTypeFor(input.imagePath)};base64,${imageBase64}`;
    const client = new OpenAI({ apiKey: config.openaiApiKey });

    const response = await client.responses.create({
      model: config.openaiModel,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: photoObservationPromptText(input.skinZoneName, input.userNote)
            },
            {
              type: "input_image",
              image_url: dataUrl,
              detail: "auto"
            }
          ]
        }
      ]
    });

    return parseObservation(response.output_text, input.medicalSourceIds);
  } catch (error) {
    return fallbackObservation(
      "Photo saved, but automated visual observation could not be generated. The image can still be used in the timeline.",
      input.medicalSourceIds
    );
  }
}
