"""Experimental neural draft generation followed by a literal contract check."""
from core.contracts.request import Conversation
from .conversation_format import prompt_tokens
from .response_verification_v109 import ResponseContract,verify_response
from ..normalization.model_input import prepare_model_input


def generate_verified_draft(model,tokenizer,conversation,contract,*,prompt_format='plain',max_tokens=96):
    # Import the optional backend only on this experimental path.
    from ...models.transformer_v10 import TransformerV10
    from ..tokenizer import BytePairTokenizer
    if not isinstance(model,TransformerV10) or not isinstance(tokenizer,BytePairTokenizer) or tokenizer.vocab_size!=model.vocab or not isinstance(conversation,Conversation) or not isinstance(contract,ResponseContract):
        raise ValueError('typed model, tokenizer, conversation and contract required')
    if type(max_tokens) is not int or not 1<=max_tokens<=256:
        raise ValueError('invalid generation bounds')
    prompt,rewrite=prepare_model_input(conversation,prompt_format)
    tokens=model.generate(prompt_tokens(tokenizer,prompt),max_tokens=max_tokens)
    output=tokenizer.decode(tokens,errors='replace').strip()
    if rewrite: output=rewrite.restore(output)
    verification=verify_response(output,contract)
    return {'contract':'future-xsus-core.verified-draft.v10.9',
            'draft':output if verification['status']=='literal_contract_satisfied' else None,
            'verification':verification,'generated_tokens':len(tokens),
            'requires_human_review':True,'production_authorized':False}
