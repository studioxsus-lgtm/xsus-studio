import { CONVERSATION_DATA_VERSION, prepareDialogueDataset, formatDialoguePrompt } from "./runtime/native/conversation-dataset.js";
import { CONVERSATION_TUNING_VERSION, fineTuneDialogues, evaluateDialogueContext } from "./runtime/native/deep-transformer.js";
import { CONVERSATION_MODEL_ID, generateDialogueAnswer } from "./runtime/native/conversation-generation.js";
import { INSTRUCTION_DATA_VERSION, prepareInstructionDataset, formatInstructionPrompt } from "./runtime/native/instruction-dataset.js";
import { INSTRUCTION_TUNING_VERSION, fineTuneInstructions, evaluateInstructions, checkInstructionMaskGradients } from "./runtime/native/deep-transformer.js";
import { INSTRUCTION_MODEL_ID, generateInstructionAnswer } from "./runtime/native/instruction-generation.js";
import { GENERATIVE_INTELLIGENCE_VERSION, generateControlledText, buildGenerationLexicon, assessGeneratedText, generateWithQualityGate, evaluateGeneration } from "./runtime/native/generative-intelligence.js";
import { DATASET_INTELLIGENCE_VERSION, prepareTrainingDataset, fingerprintTrainingRecords } from "./runtime/native/dataset-intelligence.js";
import { PROGRESSIVE_TRAINING_VERSION, trainProgressiveDeepTransformer } from "./runtime/native/deep-transformer.js";
import { DEEP_TRANSFORMER_VERSION, trainDeepTransformer, loadDeepTransformer, evaluateDeepTransformer, predictDeepTransformer, generateDeepTransformer, checkDeepTransformerGradients } from "./runtime/native/deep-transformer.js";
import { createDeepTransformerAdapter, DEEP_TRANSFORMER_ID } from "./runtime/native/deep-transformer-adapter.js";
import { BPE_VERSION, trainBpeTokenizer, loadBpeTokenizer, evaluateBpeTokenizer, validateTrainingCorpus } from "./runtime/native/bpe-tokenizer.js";
import { createBpeTransformerAdapter, BPE_TRANSFORMER_ID } from "./runtime/native/bpe-transformer-adapter.js";
import { trainTransformerModel, loadTransformerModel, evaluateTransformerModel, predictTransformerToken, generateTransformerText, checkTransformerGradients, TRANSFORMER_MODEL_VERSION } from "./runtime/native/transformer-language-model.js";
import { createTransformerModelAdapter, TRANSFORMER_MODEL_ID } from "./runtime/native/transformer-model-adapter.js";
import { trainNeuralModel, loadNeuralModel, evaluateNeuralModel, generateNeuralText, checkNeuralGradients, NEURAL_MODEL_VERSION } from "./runtime/native/neural-language-model.js";
import { createNeuralModelAdapter, NEURAL_MODEL_ID } from "./runtime/native/neural-model-adapter.js";
import { trainNativeModel, loadNativeModel, evaluateNativeModel, generateNativeText, NATIVE_MODEL_VERSION } from "./runtime/native/native-language-model.js";
import { createNativeModelAdapter, NATIVE_MODEL_ID } from "./runtime/native/native-model-adapter.js";
/**
 * XSUS AI Core — Public API
 * Version: 1.4.0
 *
 * Eksporton ndërfaqet publike të XSUS AI Core.
 */

// ============================================================
// AI CORE
// ============================================================

import {
  processAIRequest,
  AI_CORE_VERSION,
  configureAICoreModelOrchestrator,
} from "./core/ai-core.js";

import {
  XSUS_CORE_VERSION,
  SUPPORTED_LANGUAGES,
  REQUEST_TYPES,
  AI_ERROR_CODES,
  createAIRequest,
  createAIResponse,
  createAIErrorResponse,
} from "./core/ai-core-contracts.js";

// ============================================================
// REQUEST CONTEXT
// ============================================================

import {
  createRequestContext,
  isValidRequestContext,
  REQUEST_CONTEXT_VERSION,
} from "./core/request-context.js";

// ============================================================
// LANGUAGE ENGINE
// ============================================================

import {
  analyzeLanguage,
  detectLanguage,
  getLanguageInfo,
  getSupportedLanguages,
} from "./language/language-engine.js";

import {
  analyzeGrammar,
  isGrammarEngineSupported,
} from "./language/grammar-engine.js";

import {
  normalizeText,
  normalizeForSearch,
  tokenizeText,
  normalizeLanguageCode,
  getBaseLanguage,
} from "./language/normalization.js";

import { analyzeLinguisticText, resolveLinguisticLanguage, LINGUISTIC_ENGINE_VERSION } from "./language/linguistic-intelligence.js";
import { analyzeSemanticRequest, summarizeSemanticRequest, SEMANTIC_ENGINE_VERSION } from "./core/semantic-request-engine.js";
import { selectConversationContext, summarizeContextSelection, CONTEXTUAL_INTELLIGENCE_VERSION } from "./core/contextual-intelligence.js";
import { reconcileMemoryEvidence, selectScopedMemoryHistory, MEMORY_INTELLIGENCE_VERSION } from "./core/memory-intelligence.js";
import { selectKnowledgeEvidence, KNOWLEDGE_INTELLIGENCE_VERSION } from "./knowledge/knowledge-intelligence.js";
import { reasonLocally, analyzeReasoningRequest, REASONING_ENGINE_VERSION } from "./core/reasoning-engine.js";

// ============================================================
// KNOWLEDGE SERVICE
// ============================================================

import {
  searchKnowledge,
  registerKnowledgeSource,
  listKnowledgeSources,
  hasKnowledgeSource,
  unregisterKnowledgeSource,
} from "./knowledge/knowledge-service.js";

// ============================================================
// MEMORY ENGINE
// ============================================================

import {
  listMemorySessions,
} from "./core/memory-engine.js";

// ============================================================
// INTELLIGENT MEMORY RETRIEVAL ENGINE
// ============================================================

import {
  createMemoryRetrievalEngine,
  MEMORY_RETRIEVAL_ENGINE_VERSION,
} from "./core/memory-retrieval-engine.js";

// ============================================================
// EXISTING RUNTIME
// ============================================================

import {
  routeAIRequest,
} from "./runtime/router.js";

import {
  registerService,
  getService,
  hasService,
  listServices,
  unregisterService,
  clearServices,
} from "./runtime/service-registry.js";

// ============================================================
// MODEL CONTRACTS
// ============================================================

import {
  MODEL_CONTRACTS_VERSION,
  MODEL_ERROR_CODES,
  MODEL_RUNTIME_STATES,
  createModelRequest,
  createModelResponse,
  createModelError,
} from "./runtime/model-contracts.js";

// ============================================================
// MODEL RUNTIME
// ============================================================

import {
  createModelRuntime,
  MODEL_RUNTIME_VERSION,
} from "./runtime/model-runtime.js";

// ============================================================
// MODEL ADAPTER
// ============================================================

import {
  createModelAdapter,
  MODEL_ADAPTER_VERSION,
  MODEL_ADAPTER_TYPES,
} from "./runtime/model-adapter.js";

// ============================================================
// MODEL REGISTRY
// ============================================================

import {
  createModelRegistry,
  MODEL_REGISTRY_VERSION,
  MODEL_REGISTRY_ERRORS,
} from "./runtime/model-registry.js";

// ============================================================
// MODEL SELECTOR
// ============================================================

import {
  createModelSelector,
  MODEL_SELECTOR_VERSION,
  MODEL_SELECTION_ERRORS,
} from "./runtime/model-selector.js";

// ============================================================
// MODEL ORCHESTRATOR
// ============================================================

import {
  createModelOrchestrator,
  MODEL_ORCHESTRATOR_VERSION,
  MODEL_ORCHESTRATOR_ERRORS,
} from "./runtime/model-orchestrator.js";

// ============================================================
// RESPONSE QUALITY PIPELINE
// ============================================================

import {
  createResponseQualityPipeline,
  RESPONSE_QUALITY_PIPELINE_VERSION,
} from "./core/response-quality-pipeline.js";

import {
  evaluateResponseQualityPipeline,
  createResponseQualityPipelineAPI,
  getResponseQualityPipelineInfo,
  RESPONSE_QUALITY_PIPELINE_API_VERSION,
} from "./core/response-quality-pipeline-api.js";

import {
  createResponseQualityReport,
  RESPONSE_QUALITY_REPORT_VERSION,
  RESPONSE_QUALITY_REPORT_STATUSES,
} from "./core/response-quality-report.js";

import {
  evaluateResponseQuality,
  RESPONSE_QUALITY_VERSION,
} from "./core/response-quality-engine.js";

import {
  verifyResponseSource,
  verifyResponseSources,
  SOURCE_VERIFICATION_STATUSES,
  SOURCE_VERIFICATION_VERSION,
} from "./core/response-source-verifier.js";

// ============================================================
// PUBLIC LANGUAGE HELPERS
// ============================================================

/**
 * Kthen kopje të listës publike të gjuhëve të mbështetura.
 */
function getPublicSupportedLanguages() {
  return [...getSupportedLanguages()];
}

// ============================================================
// MAIN PUBLIC OBJECT
// ============================================================

/**
 * Objekti kryesor publik i XSUS AI.
 * Përmban funksionet publike dhe versionet e moduleve.
 */
export const XSUSAI = Object.freeze({

  // ----------------------------------------------------------
  // CORE
  // ----------------------------------------------------------

  get version() {
    return AI_CORE_VERSION;
  },

  get coreVersion() {
    return XSUS_CORE_VERSION;
  },

  processAIRequest,
  configureAICoreModelOrchestrator,

  // ----------------------------------------------------------
  // CORE VERSIONS
  // ----------------------------------------------------------

  AI_CORE_VERSION,
  XSUS_CORE_VERSION,
  REQUEST_CONTEXT_VERSION,

  // ----------------------------------------------------------
  // LANGUAGE
  // ----------------------------------------------------------

  analyzeLanguage,
  detectLanguage,
  getLanguageInfo,
  getSupportedLanguages: getPublicSupportedLanguages,
  analyzeLinguisticText,
  analyzeSemanticRequest,
  summarizeSemanticRequest,
  SEMANTIC_ENGINE_VERSION,
  selectConversationContext,
  summarizeContextSelection,
  CONTEXTUAL_INTELLIGENCE_VERSION,
  reconcileMemoryEvidence,
  selectScopedMemoryHistory,
  MEMORY_INTELLIGENCE_VERSION,
  selectKnowledgeEvidence,
  KNOWLEDGE_INTELLIGENCE_VERSION,
  reasonLocally,
  analyzeReasoningRequest,
  REASONING_ENGINE_VERSION,
  trainNativeModel,
  loadNativeModel,
  evaluateNativeModel,
  generateNativeText,
  createNativeModelAdapter,
  NATIVE_MODEL_VERSION,
  NATIVE_MODEL_ID,
  trainNeuralModel,
  loadNeuralModel,
  evaluateNeuralModel,
  generateNeuralText,
  checkNeuralGradients,
  createNeuralModelAdapter,
  NEURAL_MODEL_VERSION,
  NEURAL_MODEL_ID,
  trainTransformerModel,
  loadTransformerModel,
  evaluateTransformerModel,
  predictTransformerToken,
  generateTransformerText,
  checkTransformerGradients,
  TRANSFORMER_MODEL_VERSION,
  createTransformerModelAdapter,
  TRANSFORMER_MODEL_ID,
  BPE_VERSION,
  trainBpeTokenizer,
  loadBpeTokenizer,
  evaluateBpeTokenizer,
  validateTrainingCorpus,
  createBpeTransformerAdapter,
  BPE_TRANSFORMER_ID,
  DEEP_TRANSFORMER_VERSION,
  trainDeepTransformer,
  loadDeepTransformer,
  evaluateDeepTransformer,
  predictDeepTransformer,
  generateDeepTransformer,
  checkDeepTransformerGradients,
  createDeepTransformerAdapter,
  DEEP_TRANSFORMER_ID,
  DATASET_INTELLIGENCE_VERSION,
  prepareTrainingDataset,
  fingerprintTrainingRecords,
  PROGRESSIVE_TRAINING_VERSION,
  GENERATIVE_INTELLIGENCE_VERSION,
  INSTRUCTION_DATA_VERSION,
  prepareInstructionDataset,
  formatInstructionPrompt,
  INSTRUCTION_TUNING_VERSION,
  fineTuneInstructions,
  evaluateInstructions,
  checkInstructionMaskGradients,
  INSTRUCTION_MODEL_ID,
  CONVERSATION_DATA_VERSION,
  prepareDialogueDataset,
  formatDialoguePrompt,
  CONVERSATION_TUNING_VERSION,
  fineTuneDialogues,
  evaluateDialogueContext,
  CONVERSATION_MODEL_ID,
  generateDialogueAnswer,
  generateInstructionAnswer,
  generateControlledText,
  buildGenerationLexicon,
  assessGeneratedText,
  generateWithQualityGate,
  evaluateGeneration,
  trainProgressiveDeepTransformer,
  resolveLinguisticLanguage,
  LINGUISTIC_ENGINE_VERSION,

  analyzeGrammar,
  isGrammarEngineSupported,

  normalizeText,
  normalizeForSearch,
  tokenizeText,
  normalizeLanguageCode,
  getBaseLanguage,

  // ----------------------------------------------------------
  // CONTRACTS
  // ----------------------------------------------------------

  SUPPORTED_LANGUAGES,
  REQUEST_TYPES,
  AI_ERROR_CODES,

  createAIRequest,
  createAIResponse,
  createAIErrorResponse,

  // ----------------------------------------------------------
  // REQUEST CONTEXT
  // ----------------------------------------------------------

  createRequestContext,
  isValidRequestContext,

  // ----------------------------------------------------------
  // KNOWLEDGE
  // ----------------------------------------------------------

  searchKnowledge,
  registerKnowledgeSource,
  listKnowledgeSources,
  hasKnowledgeSource,
  unregisterKnowledgeSource,

  // ----------------------------------------------------------
  // MEMORY ENGINE
  // ----------------------------------------------------------

  listMemorySessions,

  // ----------------------------------------------------------
  // INTELLIGENT MEMORY RETRIEVAL
  // ----------------------------------------------------------

  createMemoryRetrievalEngine,
  MEMORY_RETRIEVAL_ENGINE_VERSION,

  // ----------------------------------------------------------
  // EXISTING RUNTIME
  // ----------------------------------------------------------

  routeAIRequest,

  registerService,
  getService,
  hasService,
  listServices,
  unregisterService,
  clearServices,

  // ----------------------------------------------------------
  // MODEL CONTRACTS
  // ----------------------------------------------------------

  MODEL_CONTRACTS_VERSION,
  MODEL_ERROR_CODES,
  MODEL_RUNTIME_STATES,

  createModelRequest,
  createModelResponse,
  createModelError,

  // ----------------------------------------------------------
  // MODEL RUNTIME
  // ----------------------------------------------------------

  createModelRuntime,
  MODEL_RUNTIME_VERSION,

  // ----------------------------------------------------------
  // MODEL ADAPTER
  // ----------------------------------------------------------

  createModelAdapter,
  MODEL_ADAPTER_VERSION,
  MODEL_ADAPTER_TYPES,

  // ----------------------------------------------------------
  // MODEL REGISTRY
  // ----------------------------------------------------------

  createModelRegistry,
  MODEL_REGISTRY_VERSION,
  MODEL_REGISTRY_ERRORS,

  // ----------------------------------------------------------
  // MODEL SELECTOR
  // ----------------------------------------------------------

  createModelSelector,
  MODEL_SELECTOR_VERSION,
  MODEL_SELECTION_ERRORS,

  // ----------------------------------------------------------
  // MODEL ORCHESTRATOR
  // ----------------------------------------------------------

  createModelOrchestrator,
  MODEL_ORCHESTRATOR_VERSION,
  MODEL_ORCHESTRATOR_ERRORS,

  // ----------------------------------------------------------
  // RESPONSE QUALITY
  // ----------------------------------------------------------

  createResponseQualityPipeline,
  evaluateResponseQualityPipeline,
  createResponseQualityPipelineAPI,
  getResponseQualityPipelineInfo,

  createResponseQualityReport,
  evaluateResponseQuality,

  verifyResponseSource,
  verifyResponseSources,

  // ----------------------------------------------------------
  // RESPONSE QUALITY CONSTANTS
  // ----------------------------------------------------------

  RESPONSE_QUALITY_REPORT_STATUSES,
  SOURCE_VERIFICATION_STATUSES,

  // ----------------------------------------------------------
  // RESPONSE QUALITY VERSIONS
  // ----------------------------------------------------------

  RESPONSE_QUALITY_PIPELINE_VERSION,
  RESPONSE_QUALITY_PIPELINE_API_VERSION,
  RESPONSE_QUALITY_REPORT_VERSION,
  RESPONSE_QUALITY_VERSION,
  SOURCE_VERIFICATION_VERSION,

  get responseQualityPipelineVersion() {
    return RESPONSE_QUALITY_PIPELINE_VERSION;
  },

  get responseQualityPipelineAPIVersion() {
    return RESPONSE_QUALITY_PIPELINE_API_VERSION;
  },

  get responseQualityVersion() {
    return RESPONSE_QUALITY_VERSION;
  },

  get responseQualityReportVersion() {
    return RESPONSE_QUALITY_REPORT_VERSION;
  },

  get sourceVerificationVersion() {
    return SOURCE_VERIFICATION_VERSION;
  },

  // ----------------------------------------------------------
  // MODEL VERSION GETTERS
  // ----------------------------------------------------------

  get modelContractsVersion() {
    return MODEL_CONTRACTS_VERSION;
  },

  get modelRuntimeVersion() {
    return MODEL_RUNTIME_VERSION;
  },

  get modelAdapterVersion() {
    return MODEL_ADAPTER_VERSION;
  },

  get modelRegistryVersion() {
    return MODEL_REGISTRY_VERSION;
  },

  get modelSelectorVersion() {
    return MODEL_SELECTOR_VERSION;
  },

  get modelOrchestratorVersion() {
    return MODEL_ORCHESTRATOR_VERSION;
  },

  // ----------------------------------------------------------
  // MEMORY VERSION GETTERS
  // ----------------------------------------------------------

  get memoryRetrievalEngineVersion() {
    return MEMORY_RETRIEVAL_ENGINE_VERSION;
  },
});

// ============================================================
// DIRECT PUBLIC EXPORTS
// ============================================================

// AI Core and contracts
export {
  processAIRequest,
  configureAICoreModelOrchestrator,
  AI_CORE_VERSION,
  XSUS_CORE_VERSION,
  SUPPORTED_LANGUAGES,
  REQUEST_TYPES,
  AI_ERROR_CODES,
  createAIRequest,
  createAIResponse,
  createAIErrorResponse,
};

// Request context
export {
  createRequestContext,
  isValidRequestContext,
  REQUEST_CONTEXT_VERSION,
};

// Language engine
export {
  analyzeLanguage,
  detectLanguage,
  getLanguageInfo,
  analyzeGrammar,
  isGrammarEngineSupported,
};

// Language normalization
export {
  normalizeText,
  normalizeForSearch,
  tokenizeText,
  normalizeLanguageCode,
  getBaseLanguage,
};

// Knowledge service
export {
  searchKnowledge,
  registerKnowledgeSource,
  listKnowledgeSources,
  hasKnowledgeSource,
  unregisterKnowledgeSource,
};

// Memory engine
export {
  listMemorySessions,
};

// Intelligent Memory Retrieval Engine
export {
  createMemoryRetrievalEngine,
  MEMORY_RETRIEVAL_ENGINE_VERSION,
};

// Existing runtime
export {
  routeAIRequest,
  registerService,
  getService,
  hasService,
  listServices,
  unregisterService,
  clearServices,
};

// Model contracts
export {
  MODEL_CONTRACTS_VERSION,
  MODEL_ERROR_CODES,
  MODEL_RUNTIME_STATES,
  createModelRequest,
  createModelResponse,
  createModelError,
};

// Model runtime
export {
  createModelRuntime,
  MODEL_RUNTIME_VERSION,
};

// Model adapter
export {
  createModelAdapter,
  MODEL_ADAPTER_VERSION,
  MODEL_ADAPTER_TYPES,
};

// Model registry
export {
  createModelRegistry,
  MODEL_REGISTRY_VERSION,
  MODEL_REGISTRY_ERRORS,
};

// Model selector
export {
  createModelSelector,
  MODEL_SELECTOR_VERSION,
  MODEL_SELECTION_ERRORS,
};

// Model orchestrator
export {
  createModelOrchestrator,
  MODEL_ORCHESTRATOR_VERSION,
  MODEL_ORCHESTRATOR_ERRORS,
};

// Response Quality Pipeline
export {
  createResponseQualityPipeline,
  RESPONSE_QUALITY_PIPELINE_VERSION,
};

// Response Quality Pipeline API
export {
  evaluateResponseQualityPipeline,
  createResponseQualityPipelineAPI,
  getResponseQualityPipelineInfo,
  RESPONSE_QUALITY_PIPELINE_API_VERSION,
};

// Response Quality Report
export {
  createResponseQualityReport,
  RESPONSE_QUALITY_REPORT_VERSION,
  RESPONSE_QUALITY_REPORT_STATUSES,
};

// Response Quality Engine
export {
  evaluateResponseQuality,
  RESPONSE_QUALITY_VERSION,
};

// Response Source Verifier
export {
  verifyResponseSource,
  verifyResponseSources,
  SOURCE_VERIFICATION_STATUSES,
  SOURCE_VERIFICATION_VERSION,
};

// Public language list
export {
  getPublicSupportedLanguages as getSupportedLanguages,
};

export { analyzeLinguisticText, resolveLinguisticLanguage, LINGUISTIC_ENGINE_VERSION };

export { analyzeSemanticRequest, summarizeSemanticRequest, SEMANTIC_ENGINE_VERSION };

export { selectConversationContext, summarizeContextSelection, CONTEXTUAL_INTELLIGENCE_VERSION };

export { reconcileMemoryEvidence, selectScopedMemoryHistory, MEMORY_INTELLIGENCE_VERSION };

export { selectKnowledgeEvidence, KNOWLEDGE_INTELLIGENCE_VERSION };

export { reasonLocally, analyzeReasoningRequest, REASONING_ENGINE_VERSION };

export { trainNativeModel, loadNativeModel, evaluateNativeModel, generateNativeText, createNativeModelAdapter, NATIVE_MODEL_VERSION, NATIVE_MODEL_ID };

export { trainNeuralModel, loadNeuralModel, evaluateNeuralModel, generateNeuralText, checkNeuralGradients, createNeuralModelAdapter, NEURAL_MODEL_VERSION, NEURAL_MODEL_ID };

export { trainTransformerModel, loadTransformerModel, evaluateTransformerModel, predictTransformerToken, generateTransformerText, checkTransformerGradients, TRANSFORMER_MODEL_VERSION, createTransformerModelAdapter, TRANSFORMER_MODEL_ID };

export { BPE_VERSION, trainBpeTokenizer, loadBpeTokenizer, evaluateBpeTokenizer, validateTrainingCorpus, createBpeTransformerAdapter, BPE_TRANSFORMER_ID };

export { DEEP_TRANSFORMER_VERSION, trainDeepTransformer, loadDeepTransformer, evaluateDeepTransformer, predictDeepTransformer, generateDeepTransformer, checkDeepTransformerGradients, createDeepTransformerAdapter, DEEP_TRANSFORMER_ID };

export { DATASET_INTELLIGENCE_VERSION, prepareTrainingDataset, fingerprintTrainingRecords, PROGRESSIVE_TRAINING_VERSION, trainProgressiveDeepTransformer };

export { GENERATIVE_INTELLIGENCE_VERSION, generateControlledText, buildGenerationLexicon, assessGeneratedText, generateWithQualityGate, evaluateGeneration };

export { INSTRUCTION_DATA_VERSION, prepareInstructionDataset, formatInstructionPrompt, INSTRUCTION_TUNING_VERSION, fineTuneInstructions, evaluateInstructions, checkInstructionMaskGradients, INSTRUCTION_MODEL_ID, generateInstructionAnswer };

export { CONVERSATION_DATA_VERSION, prepareDialogueDataset, formatDialoguePrompt, CONVERSATION_TUNING_VERSION, fineTuneDialogues, evaluateDialogueContext, CONVERSATION_MODEL_ID, generateDialogueAnswer };
