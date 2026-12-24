import assert from "node:assert/strict";
import test from "node:test";

import { normalizeWhatsappGroupUrl } from "../../src/lib/events/whatsapp-group.ts";

const clean = "https://chat.whatsapp.com/AbCdEf0123456789AbCdEf";

test("un lien de groupe WhatsApp est accepté et débarrassé de ses paramètres", () => {
  assert.equal(normalizeWhatsappGroupUrl(` ${clean} `), clean);
  assert.equal(normalizeWhatsappGroupUrl(`${clean}?mode=gi_t`), clean);
});

test("tout autre lien est refusé", () => {
  for (const value of ["", null, undefined, "javascript:alert(1)", "https://wa.me/243812345678", "http://chat.whatsapp.com/AbCdEf0123456789", "https://chat.whatsapp.com.evil.test/AbCdEf0123456789", "https://chat.whatsapp.com/"]) {
    assert.equal(normalizeWhatsappGroupUrl(value), null);
  }
});
