import type { ExtensionMessage } from "@/types";
import {
  saveEvidence,
  getEvidenceForDomain,
  clearEvidenceForDomain,
} from "@/lib/db";
import { computeTrustRecord } from "@/lib/trustScore";

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep the message channel open for the async response
});

async function handleMessage(message: ExtensionMessage) {
  switch (message.type) {
    case "SCAN_RESULT": {
      await saveEvidence(message.evidence);
      const allEvidence = await getEvidenceForDomain(message.domain);
      const trust = computeTrustRecord(message.domain, allEvidence);
      await updateBadgeText(trust.grade);
      return { ok: true, trust };
    }

    case "GET_TRUST_SCORE": {
      const evidence = await getEvidenceForDomain(message.domain);
      const trust = computeTrustRecord(message.domain, evidence);
      return { ok: true, trust };
    }

    case "GET_EVIDENCE": {
      const evidence = await getEvidenceForDomain(message.domain);
      return { ok: true, evidence };
    }

    case "CLEAR_DOMAIN": {
      await clearEvidenceForDomain(message.domain);
      return { ok: true };
    }

    case "LOCATE_ELEMENT": {
      // Locating happens in the content script's context; the background
      // worker just forwards the request to the active tab.
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        await chrome.tabs.sendMessage(tab.id, message);
      }
      return { ok: true };
    }

    default:
      return { ok: false, error: "unknown-message-type" };
  }
}

async function updateBadgeText(grade: string): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  await chrome.action.setBadgeText({ tabId: tab.id, text: grade });
  await chrome.action.setBadgeBackgroundColor({
    tabId: tab.id,
    color: badgeColorForGrade(grade),
  });
}

function badgeColorForGrade(grade: string): string {
  switch (grade) {
    case "A+":
    case "A":
      return "#16a34a";
    case "B":
      return "#65a30d";
    case "C":
      return "#ca8a04";
    case "D":
      return "#ea580c";
    default:
      return "#dc2626";
  }
}
