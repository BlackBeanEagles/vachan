import assert from "node:assert/strict";
import { test } from "node:test";
import {
  claimReadback,
  emptyClaim,
  pendingField,
  safetyStop,
} from "../lib/insurance.ts";

test("the first missing field is injury status, before policy and vehicle IDs", () => {
  assert.equal(pendingField(emptyClaim), "injured");
  assert.equal(pendingField({ ...emptyClaim, injured: false }), "policyNumber");
});

test("an injury report pauses intake even when a previous turn reported no injury", () => {
  const previous = { ...emptyClaim, injured: false };
  assert.equal(safetyStop(previous, previous, "My passenger is bleeding."), true);
  assert.equal(safetyStop(previous, previous, "मुझे चोट लगी है।"), true);
  assert.equal(safetyStop(previous, previous, "No one was hurt."), false);
  assert.equal(safetyStop(emptyClaim, { ...emptyClaim, injured: true }, "किसी को चोट नहीं लगी? पॉलिसी नंबर PS2123।"), false);
  assert.equal(safetyStop(previous, previous, "Nobody was hurt, but my passenger is bleeding."), true);
});

test("readback spells out the exact policy and registration characters", () => {
  const draft = { ...emptyClaim, policyNumber: "PS2T001", vehicleNumber: "KA05MK4321", injured: false };
  assert.match(claimReadback(draft), /P S 2 T 0 0 1/);
  assert.match(claimReadback(draft), /K A 0 5 M K 4 3 2 1/);
});
