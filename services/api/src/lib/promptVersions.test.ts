import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PHOTO_OBSERVATION_PROMPT,
  PROMPT_VERSION_SPECS,
  photoObservationPromptText,
  promptTrace
} from "./promptVersions";

describe("prompt version metadata", () => {
  it("creates stable prompt trace metadata", () => {
    const trace = promptTrace(PHOTO_OBSERVATION_PROMPT);

    assert.equal(trace.promptKey, "photo_observation");
    assert.equal(trace.promptVersion, "v1");
    assert.match(trace.promptHash, /^[a-f0-9]{64}$/);
  });

  it("keeps registered prompt versions unique", () => {
    const keys = PROMPT_VERSION_SPECS.map((spec) => `${spec.promptKey}:${spec.version}`);

    assert.equal(new Set(keys).size, PROMPT_VERSION_SPECS.length);
    assert.ok(PROMPT_VERSION_SPECS.every((spec) => spec.purpose.length > 0 && spec.promptText.length > 0));
  });

  it("renders the photo observation prompt template without changing the version hash", () => {
    const rendered = photoObservationPromptText("Neck", "after workout");
    const trace = promptTrace(PHOTO_OBSERVATION_PROMPT);

    assert.match(rendered, /Skin zone: Neck/);
    assert.match(rendered, /User note: after workout/);
    assert.doesNotMatch(rendered, /\{\{/);
    assert.match(trace.promptHash, /^[a-f0-9]{64}$/);
  });
});
