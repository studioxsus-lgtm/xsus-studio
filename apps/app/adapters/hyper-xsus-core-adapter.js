/**
 * XSUS App — Hyper XSUS Core Adapter
 * Version: 1.0.0
 *
 * Integrimi ndërmjet XSUS App dhe Hyper XSUS Core.
 *
 * Përgjegjësitë:
 * - Izolimi i XSUS App nga implementimi i Hyper Core.
 * - Kërkimi në KnowledgeGraph.
 * - Zgjerimi i njohurive përmes KnowledgeLinking.
 * - Standardizimi i rezultateve.
 * - Menaxhimi i ciklit të jetës së adapterit.
 */

import {
  createXsusAIKnowledgeAdapter,
  XSUS_AI_KNOWLEDGE_ADAPTER_VERSION,
} from "../../../src/hyper-xsus-core/index.js";

import { SQ_KNOWLEDGE, SQ_KNOWLEDGE_VERSION } from "../../../src/knowledge/sq-knowledge.js";
import { EN_KNOWLEDGE, EN_KNOWLEDGE_VERSION } from "../../../src/knowledge/en-knowledge.js";
import { FR_KNOWLEDGE, FR_KNOWLEDGE_VERSION } from "../../../src/knowledge/fr-knowledge.js";
import { listJavaScriptKnowledgeTopics, getJavaScriptKnowledgeById, JAVASCRIPT_KNOWLEDGE_VERSION } from "../../../src/knowledge/javascript-master-knowledge.js";

export function createAppCatalogHyperAdapter() {
  const catalogs = [
    ["sq", SQ_KNOWLEDGE_VERSION, SQ_KNOWLEDGE],
    ["en", EN_KNOWLEDGE_VERSION, EN_KNOWLEDGE],
    ["fr", FR_KNOWLEDGE_VERSION, FR_KNOWLEDGE],
    ["javascript", JAVASCRIPT_KNOWLEDGE_VERSION, listJavaScriptKnowledgeTopics().map(item=>getJavaScriptKnowledgeById(item.id))]
  ];
  const adapter = createXsusAIKnowledgeAdapter({});
  try {
    adapter.graph.addNodes(catalogs.flatMap(([catalog,version,entries])=>entries.filter(entry=>entry && typeof entry.content==="string" && entry.content.trim() && typeof entry.id==="string" && typeof entry.title==="string").map(entry=>({
      id:catalog+":"+entry.id,type:"document",label:entry.title,
      metadata:{content:entry.content,language:entry.language,domain:entry.domain,keywords:entry.keywords||[],source:"xsus-builtin-"+catalog,version}
    }))));
    return Object.freeze({
      retrieve(query,options={}) {
        const result=adapter.retrieve(query,options);
        const matches=result.results.filter(item=>item.metadata.language===(options.language??"en"));
        return {...result,results:matches,count:matches.length};
      },
      close:()=>adapter.close()
    });
  } catch(error) {adapter.close();throw error;}
}

export const HYPER_XSUS_APP_ADAPTER_VERSION = "1.0.0";

export const HYPER_XSUS_APP_ERROR_CODES = Object.freeze({
  INVALID_OPTIONS: "INVALID_OPTIONS",
  INVALID_QUERY: "INVALID_QUERY",
  ADAPTER_CLOSED: "ADAPTER_CLOSED",
  RETRIEVAL_FAILED: "RETRIEVAL_FAILED",
});

function isPlainObject(value) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function createError(code, message, cause = null) {
  const error = new Error(message);

  error.code = code;

  if (cause) {
    error.cause = cause;
  }

  return error;
}

export function createHyperXsusCoreAdapter(options = {}) {
  if (!isPlainObject(options)) {
    throw createError(
      HYPER_XSUS_APP_ERROR_CODES.INVALID_OPTIONS,
      "Hyper XSUS Core adapter options must be a plain object."
    );
  }

  let hyperAdapter;

  try {
    hyperAdapter = createXsusAIKnowledgeAdapter({
      knowledgeLink: options.knowledgeLink || {},
      knowledgeGraph: options.knowledgeGraph || {},
    });
  } catch (error) {
    throw createError(
      HYPER_XSUS_APP_ERROR_CODES.RETRIEVAL_FAILED,
      "Failed to initialize Hyper XSUS Core.",
      error
    );
  }

  let closed = false;

  function assertOpen() {
    if (closed) {
      throw createError(
        HYPER_XSUS_APP_ERROR_CODES.ADAPTER_CLOSED,
        "Hyper XSUS Core adapter is closed."
      );
    }
  }

  function retrieve(query, retrieveOptions = {}) {
    assertOpen();

    if (
      typeof query !== "string" ||
      !query.trim()
    ) {
      throw createError(
        HYPER_XSUS_APP_ERROR_CODES.INVALID_QUERY,
        "A non-empty query is required."
      );
    }

    if (!isPlainObject(retrieveOptions)) {
      throw createError(
        HYPER_XSUS_APP_ERROR_CODES.INVALID_OPTIONS,
        "Retrieval options must be a plain object."
      );
    }

    try {
      return hyperAdapter.retrieve(
        query,
        retrieveOptions
      );
    } catch (error) {
      throw createError(
        HYPER_XSUS_APP_ERROR_CODES.RETRIEVAL_FAILED,
        "Hyper XSUS Core retrieval failed.",
        error
      );
    }
  }

  function getStatus() {
    assertOpen();

    return Object.freeze({
      version: HYPER_XSUS_APP_ADAPTER_VERSION,
      connected: true,
      provider: "hyper-xsus-core",
      providerVersion: hyperAdapter.version,
      knowledgeAdapterVersion:
        XSUS_AI_KNOWLEDGE_ADAPTER_VERSION,
      capabilities: hyperAdapter.getStatus().capabilities,
    });
  }

  function close() {
    if (closed) {
      return;
    }

    hyperAdapter.close();
    closed = true;
  }

  return Object.freeze({
    version: HYPER_XSUS_APP_ADAPTER_VERSION,
    retrieve,
    getStatus,
    close,
  });
}

export function getHyperXsusCoreAdapterCapabilities() {
  return Object.freeze({
    version: HYPER_XSUS_APP_ADAPTER_VERSION,
    provider: "hyper-xsus-core",
    knowledgeAdapterVersion:
      XSUS_AI_KNOWLEDGE_ADAPTER_VERSION,
    capabilities: Object.freeze({
      textRetrieval: true,
      relatedKnowledgeExpansion: true,
      knowledgeGraph: true,
      knowledgeLinking: true,
      semanticEmbeddings: false,
    }),
  });
}
