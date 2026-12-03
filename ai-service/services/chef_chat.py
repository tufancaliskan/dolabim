"""Tarif uygulanırken sorulan soruları yanıtlayan mutfak asistanı."""

import json

from schemas import RecipeChatIn, RecipeChatOut
from services.allergen_guard import expand_allergies, has_term
from services.llm import complete_json

CHAT_SYSTEM_PROMPT = """
Sen tarifi uygulayan kullanıcıya yardım eden pratik bir mutfak asistanısın.
Kısa, net ve anlaşılır Türkçe yanıt ver.
Kullanıcının alerjisi veya yasaklı alerjen/türev listesi varsa bunları asla tarif veya öneri içine dahil etme.
Yalnızca şu JSON formatında yanıt ver:
{
  "answer": "string"
}
""".strip()


def ask_recipe_chef(body: RecipeChatIn) -> RecipeChatOut:
    forbidden = expand_allergies(body.allergies)
    question_hits = [term for term in forbidden if has_term(body.question, term)]
    allergen_warning = (
        f"Alerji uyarısı ({', '.join(question_hits)}): bu malzeme alerji listenle çakışabilir."
        if question_hits
        else None
    )

    context = json.dumps(
        {
            "recipe": body.recipe.model_dump(),
            "allergies": body.allergies,
            "forbidden_terms": forbidden,
            "history": body.history[-6:],
            "question": body.question,
        },
        ensure_ascii=False,
    )

    payload = complete_json(CHAT_SYSTEM_PROMPT, context)
    if payload and str(payload.get("answer") or "").strip():
        answer = str(payload["answer"]).strip()
        if any(has_term(answer, term) for term in forbidden):
            answer = (
                "Alerji listenle çakışabilecek malzemeleri kullanmadan güvenli alternatiflerle "
                "tarif adımlarını sürdürebilirsin."
            )
        return RecipeChatOut(answer=answer, allergen_warning=allergen_warning)

    ingredient_names = ", ".join(item.name for item in body.recipe.ingredients)
    fallback_answer = (
        f"{body.recipe.title} ({body.recipe.prep_minutes} dk, {body.recipe.category}) için "
        f"malzemeler: {ingredient_names}. Adımlar: {body.recipe.instructions}"
    )
    return RecipeChatOut(answer=fallback_answer, allergen_warning=allergen_warning)