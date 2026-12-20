import "server-only";

import { CHANGE_TOOLS } from "@/lib/ai/tools/changes";
import { LOOKUP_TOOLS } from "@/lib/ai/tools/lookups";
import type { Caller, Tool } from "@/lib/ai/tools/types";

/** Every tool, once. The MCP server, the chats and n8n all read this list. */
export const TOOLS: Tool[] = [...LOOKUP_TOOLS, ...CHANGE_TOOLS];

/**
 * Shared functions that have no tool on purpose (decision 2 in
 * docs/phase7_plan.md). A test fails when a function is in neither place.
 */
export const WITHOUT_TOOL: Record<string, string> = {
  "admins.createAdmin": "Only a person may create an admin.",
  "ai-settings.saveAiSettings": "The AI must not change its own settings.",
  "ai-settings.saveProviderKey": "The AI must not see or change API keys.",
  "ai-settings.removeProviderKey": "The AI must not see or change API keys.",
  "ai-settings.testProvider": "Part of the AI settings.",
  "ai-settings.createN8nKey": "The AI must not see or change keys.",
  "ai-settings.removeN8nKey": "The AI must not see or change keys.",
  "ai-actions.proposeAction": "Saves what a tool wants to do.",
  "ai-actions.confirmAction": "Only a person may confirm.",
  "ai-actions.cancelAction": "Only a person may cancel.",
  "reports.summariseFinances": "Already uses the AI. Tools get the figures themselves.",
  "reports.createList": "Already uses the AI, with the report_ tools.",
  "admission-review.reviewApplications": "Already uses the AI, with the admin's rules.",
  "admission-review.applyDecisions": "Uses approve_admission and reject_admission.",
  "documents.startDocument": "Takes a file. Only a person decides what the AI may tell.",
  "documents.startNewVersion": "Takes a file. Only a person decides what the AI may tell.",
  "documents.finishUpload": "Part of the upload.",
  "documents.changeDocument": "Only a person decides who may get answers from a document.",
  "documents.retryDocument": "Part of the Documents page.",
  "documents.removeDocument": "Only a person decides what the AI may tell.",
  "documents.switchDocuments": "The AI must not change its own settings.",
  "documents.tryQuestion": "search_school_documents does the same.",
  "admissions.startAdmissionUpload": "Takes files. create_admission adds an application without them.",
  "papers.startMaterial": "Part of making a paper from a file.",
  "papers.generatePaper": "Already uses the AI, and takes a file.",
  "papers.findWeakTopics": "Reads only. get_weak_topics offers the same.",
  "accounts.createAccount": "A helper of createTeacher and createAdmin.",
  "accounts.setAccountActive": "The AI must not change who can sign in.",
};

export function findTool(name: string) {
  return TOOLS.find((tool) => tool.name === name);
}

export function toolsFor(role: Caller["role"]) {
  return TOOLS.filter((tool) => tool.roles.includes(role));
}
